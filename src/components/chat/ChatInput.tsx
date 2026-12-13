import React, { useState, useRef, useCallback } from "react";
import {
  Send,
  X,
  Image as ImageIcon,
  Loader2,
  CircleAlert,
  CornerUpLeft,
  Terminal,
  Video,
  Phone,
  Lock,
} from "lucide-react";
import Image from "next/image";
import { CallType, Message } from "@/types/chat";

interface ChatInputProps {
  onSendMessage: (text: string, imageUrl?: string, isViewOnce?: boolean) => void;
  onSendWhisper?: (targetUser: string, text: string) => void;
  onTyping: (isTyping: boolean) => void;
  onStartCall?: (callType: CallType, targetUser?: string) => void;
  onStartSilentVc?: (targetUser: string) => void;
  onSetSilentVcAllowed?: (allowed: boolean) => void;
  activeUsers?: string[];
  currentUsername?: string;
  replyTo?: Message | null;
  onCancelReply?: () => void;
}

interface CliCommand {
  command: "/video-call" | "/voice-call" | "/whisper" | "/silent-vc" | "/silent-vc-allow";
  callType?: CallType;
  label: string;
  description: string;
}

const CLI_COMMANDS: CliCommand[] = [
  {
    command: "/video-call",
    callType: "video",
    label: "/video-call [@all | @user]",
    description: "Send a P2P video call request (@all notifies new joiners too)",
  },
  {
    command: "/voice-call",
    callType: "voice",
    label: "/voice-call [@all | @user]",
    description: "Send a P2P voice call request (@all notifies new joiners too)",
  },
  {
    command: "/whisper",
    label: "/whisper @user <message>",
    description: "Silently send a private message only @user can see",
  },
  {
    command: "/silent-vc",
    callType: "video",
    label: "/silent-vc @user",
    description: "Auto-connect video call if @user enabled /silent-vc-allow true",
  },
  {
    command: "/silent-vc-allow",
    label: "/silent-vc-allow <true|false>",
    description: "Opt in or out of auto-answering incoming /silent-vc calls",
  },
];

import { compressImage } from "@/services/mediaService";
export default function ChatInput({
  onSendMessage,
  onSendWhisper,
  onTyping,
  onStartCall,
  onStartSilentVc,
  onSetSilentVcAllowed,
  activeUsers = [],
  currentUsername,
  replyTo,
  onCancelReply,
}: ChatInputProps) {
  const [inputText, setInputText] = useState("");
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isViewOnce, setIsViewOnce] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [inputError, setInputError] = useState("");
  const [selectedPaletteIdx, setSelectedPaletteIdx] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const processFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setInputError("Please select a valid image file.");
      return;
    }

    setInputError("");
    setIsProcessing(true);

    try {
      // Compress image directly on canvas to lightweight WebP data URL
      const compressedWebP = await compressImage(file);
      setSelectedImage(compressedWebP);
    } catch (err) {
      console.error("Compression error:", err);
      setInputError("Failed to process photo.");
      setSelectedImage(null);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith("image/")) {
        const file = items[i].getAsFile();
        if (file) {
          processFile(file);
          e.preventDefault();
          break;
        }
      }
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInputText(val);
    setSelectedPaletteIdx(0);
    if (inputError) setInputError("");

    // Keep CLI commands (especially /whisper) silent without broadcasting typing indicator
    if (val.trimStart().startsWith("/")) {
      onTyping(false);
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      return;
    }

    // Notify typing state
    onTyping(true);

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      onTyping(false);
    }, 2000);
  };

  // Determine active CLI suggestion mode
  const trimmedStart = inputText.trimStart();
  const isCommandMode = trimmedStart.startsWith("/") && !selectedImage;
  const commandMatch = trimmedStart.match(/^(\S+)(?:\s+(.*))?$/);
  const typedCmd = commandMatch?.[1]?.toLowerCase() ?? "/";
  const hasSpaceAfterCmd = /^\/\S+\s/.test(trimmedStart);
  const afterCmdText = commandMatch?.[2] ?? "";
  const hasMessageAfterTarget = /^\S+\s/.test(afterCmdText);
  const typedArg = afterCmdText.replace(/^@/, "").toLowerCase();

  const exactCliCommand = CLI_COMMANDS.find((c) => c.command === typedCmd);

  const matchingCommands = isCommandMode && !hasSpaceAfterCmd
    ? CLI_COMMANDS.filter((c) => c.command.startsWith(typedCmd))
    : [];

  const peerSuggestions =
    isCommandMode && hasSpaceAfterCmd && exactCliCommand && !hasMessageAfterTarget
      ? (exactCliCommand.command === "/silent-vc-allow"
          ? ["true", "false"]
          : exactCliCommand.command === "/whisper" || exactCliCommand.command === "/silent-vc"
            ? activeUsers.filter((u) => u !== currentUsername)
            : ["all", ...activeUsers.filter((u) => u !== currentUsername)]
        ).filter((u) => u.toLowerCase().includes(typedArg))
      : [];

  const executeCliCommand = useCallback(
    (rawText: string): boolean => {
      const clean = rawText.trim();
      if (!clean.startsWith("/")) return false;

      const parts = clean.split(/\s+/);
      const cmdName = parts[0].toLowerCase();

      const matched = CLI_COMMANDS.find((c) => c.command === cmdName);
      if (!matched) {
        setInputError(
          `Unknown command "${parts[0]}". Try /video-call, /voice-call, /whisper, or /silent-vc.`
        );
        return true;
      }

      if (matched.command === "/silent-vc-allow") {
        const arg = parts[1]?.toLowerCase();
        if (arg !== "true" && arg !== "false") {
          setInputError("Usage: /silent-vc-allow true  (or false)");
          return true;
        }
        onSetSilentVcAllowed?.(arg === "true");
      } else if (matched.command === "/silent-vc") {
        const rawTarget = parts[1]?.replace(/^@/, "").trim();
        if (!rawTarget) {
          setInputError("Usage: /silent-vc @username");
          return true;
        }
        onStartSilentVc?.(rawTarget);
      } else if (matched.command === "/whisper") {
        const whisperMatch = clean.match(/^\/whisper\s+(\S+)(?:\s+([\s\S]+))?$/i);
        const rawTarget = whisperMatch?.[1]?.replace(/^@/, "").trim();
        const whisperText = whisperMatch?.[2]?.trim();

        if (!rawTarget) {
          setInputError("Usage: /whisper @username <message>");
          return true;
        }

        const matchedUser = activeUsers.find(
          (u) => u.toLowerCase() === rawTarget.toLowerCase()
        );
        if (!matchedUser) {
          setInputError(`User "@${rawTarget}" is not currently in this room.`);
          return true;
        }
        if (matchedUser === currentUsername) {
          setInputError("You cannot whisper to yourself.");
          return true;
        }
        if (!whisperText) {
          setInputError(`Enter a message to whisper to @${matchedUser}.`);
          return true;
        }

        if (onSendWhisper) {
          onSendWhisper(matchedUser, whisperText);
        }
      } else if (matched.callType && onStartCall) {
        const targetArg = parts[1];
        onStartCall(matched.callType, targetArg);
      }

      setInputText("");
      setInputError("");
      onTyping(false);
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      return true;
    },
    [
      activeUsers,
      currentUsername,
      onSendWhisper,
      onStartCall,
      onStartSilentVc,
      onSetSilentVcAllowed,
      onTyping,
    ]
  );

  const applyCommandSuggestion = (cmd: CliCommand) => {
    setInputText(`${cmd.command} `);
    setSelectedPaletteIdx(0);
    inputRef.current?.focus();
  };

  const handleSelectPeerSuggestion = (peerUsername: string) => {
    if (!exactCliCommand) return;
    if (exactCliCommand.command === "/whisper") {
      setInputText(`/whisper @${peerUsername} `);
      setSelectedPaletteIdx(0);
      setInputError("");
      inputRef.current?.focus();
      return;
    }
    if (exactCliCommand.command === "/silent-vc-allow") {
      onSetSilentVcAllowed?.(peerUsername === "true");
    } else if (exactCliCommand.command === "/silent-vc") {
      onStartSilentVc?.(peerUsername);
    } else if (exactCliCommand.callType && onStartCall) {
      onStartCall(exactCliCommand.callType, peerUsername);
    }
    setInputText("");
    setInputError("");
    onTyping(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isCommandMode) return;

    const totalItems =
      matchingCommands.length > 0 ? matchingCommands.length : peerSuggestions.length;
    if (totalItems === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedPaletteIdx((prev) => (prev + 1) % totalItems);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedPaletteIdx((prev) => (prev - 1 + totalItems) % totalItems);
    } else if (e.key === "Tab") {
      e.preventDefault();
      if (matchingCommands.length > 0) {
        const picked = matchingCommands[selectedPaletteIdx] || matchingCommands[0];
        applyCommandSuggestion(picked);
      } else if (peerSuggestions.length > 0 && exactCliCommand) {
        const picked = peerSuggestions[selectedPaletteIdx] || peerSuggestions[0];
        setInputText(
          exactCliCommand.command === "/whisper"
            ? `/whisper @${picked} `
            : `${exactCliCommand.command} @${picked}`
        );
      }
    } else if (e.key === "Escape") {
      setInputText("");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isProcessing) return;

    // Intercept CLI call commands
    if (!selectedImage && inputText.trim().startsWith("/")) {
      // If user typed partial command like "/vi" and hits Enter, autocomplete if 1 match
      if (!hasSpaceAfterCmd && !exactCliCommand && matchingCommands.length > 0) {
        const picked = matchingCommands[selectedPaletteIdx] || matchingCommands[0];
        applyCommandSuggestion(picked);
        return;
      }
      if (
        exactCliCommand?.command === "/whisper" &&
        !hasMessageAfterTarget &&
        peerSuggestions.length > 0
      ) {
        const picked = peerSuggestions[selectedPaletteIdx] || peerSuggestions[0];
        handleSelectPeerSuggestion(picked);
        return;
      }
      executeCliCommand(inputText);
      return;
    }

    if (inputText.trim() || selectedImage) {
      onSendMessage(inputText.trim(), selectedImage ?? undefined, isViewOnce);
      setInputText("");
      setSelectedImage(null);
      setIsViewOnce(false);

      // Notify typing stopped
      onTyping(false);
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    }
  };

  const canSubmit = (Boolean(inputText.trim()) || Boolean(selectedImage)) && !isProcessing;

  return (
    <div className="mx-2 sm:mx-4 mb-[max(0.5rem,calc(env(safe-area-inset-bottom)+0.25rem))] mt-1 p-2.5 sm:p-3.5 clay !rounded-xl relative max-w-full min-w-0 z-20">
      {/* Input Error Banner */}
      {inputError && (
        <div className="mb-2 text-xs font-semibold text-[#ff9db3] bg-[#4a2132] rounded-xl p-2.5 flex items-center justify-between min-w-0">
          <span className="truncate">{inputError}</span>
          <button onClick={() => setInputError("")} className="shrink-0 ml-2">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* WhatsApp-Style Reply Preview Bar */}
      {replyTo && (
        <div className="mb-2.5 sm:mb-3 flex items-center justify-between field !rounded-2xl !border-l-[5px] !border-l-[var(--purple)] px-3 sm:px-3.5 py-2 text-xs animate-in slide-in-from-bottom-2 duration-200 min-w-0">
          <div className="flex-1 min-w-0 pr-2 sm:pr-3">
            <div className="flex items-center gap-1.5 mb-0.5">
              <CornerUpLeft className="w-3 h-3 text-[var(--purple)] shrink-0" />
              <span className="font-bold text-[11px] text-[var(--purple)] truncate tracking-wide">
                Replying to {replyTo.username}
              </span>
            </div>
            <p className="text-xs text-[var(--ink-body)] line-clamp-2 break-words [overflow-wrap:anywhere] [word-break:break-word] leading-snug">
              {replyTo.text || (replyTo.imageUrl ? "📷 Photo" : "Message")}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            className="p-1.5 btn-soft !rounded-lg shrink-0 ml-1 sm:ml-2 touch-manipulation"
            title="Cancel reply"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Image Preview Bar with WhatsApp View Once (1) Toggle */}
      {(selectedImage || isProcessing) && (
        <div className="mb-2.5 sm:mb-3 flex items-center gap-2.5 sm:gap-3 field !rounded-2xl p-2 sm:p-2.5 max-w-sm relative animate-in fade-in-50 duration-200">
          <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden bg-[var(--clay-2)] shadow-[0_0_0_3px_var(--rim)] shrink-0 flex items-center justify-center">
            {isProcessing ? (
              <Loader2 className="w-5 h-5 sm:w-6 sm:h-6 text-[var(--purple)] animate-spin" />
            ) : selectedImage ? (
              <Image
                src={selectedImage}
                alt="Upload preview"
                fill
                unoptimized
                className="object-cover"
              />
            ) : null}
          </div>

          <div className="flex-1 min-w-0">
            <span className="text-xs font-bold text-[var(--ink)] block truncate">
              {isProcessing ? "Processing photo..." : "Attached photo"}
            </span>
            <span className="text-[10px] font-medium text-[var(--ink-soft)] block truncate">
              {isProcessing ? "Optimizing image" : isViewOnce ? "Strict View Once enabled" : "Standard media photo"}
            </span>
          </div>

          {!isProcessing && selectedImage && (
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              {/* WhatsApp View Once (1) Toggle Button */}
              <button
                type="button"
                onClick={() => setIsViewOnce(!isViewOnce)}
                className={`flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-full text-xs font-bold touch-manipulation ${
                  isViewOnce
                    ? "btn-clay btn-mint"
                    : "btn-soft"
                }`}
                title={isViewOnce ? "View Once active" : "Enable View Once"}
              >
                <CircleAlert className="w-3.5 h-3.5" />
                <span>1</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedImage(null);
                  setIsViewOnce(false);
                }}
                className="p-1.5 btn-soft !rounded-full shrink-0 touch-manipulation"
                title="Remove photo"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* CLI Command / Target User Autocomplete Popup */}
      {isCommandMode && (matchingCommands.length > 0 || peerSuggestions.length > 0) && (
        <div
          role="listbox"
          className="absolute bottom-full left-0 right-0 mb-2 p-2 clay !rounded-2xl z-30 pop-in space-y-1"
        >
          <div className="flex items-center justify-between px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">
            <span className="flex items-center gap-1.5">
              <Terminal className="w-3 h-3 text-[var(--purple)]" />
              {matchingCommands.length > 0
                ? "CLI Commands"
                : exactCliCommand?.command === "/silent-vc-allow"
                  ? "Auto-Accept /silent-vc"
                  : exactCliCommand?.command === "/whisper"
                    ? "Whisper Target (@user)"
                    : `Direct Call Target (${exactCliCommand?.command})`}
            </span>
            <span>Tab / Enter</span>
          </div>

          {matchingCommands.length > 0
            ? matchingCommands.map((cmd, idx) => (
                <button
                  key={cmd.command}
                  type="button"
                  onClick={() => applyCommandSuggestion(cmd)}
                  className={`w-full text-left px-3 py-2 rounded-xl flex items-center justify-between gap-2 transition-colors ${
                    idx === selectedPaletteIdx
                      ? "bg-[var(--purple)]/20 text-[var(--ink)]"
                      : "hover:bg-[var(--clay-2)] text-[var(--ink-body)]"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {cmd.callType === "video" ? (
                      <Video className="w-4 h-4 text-[var(--purple)] shrink-0" />
                    ) : cmd.callType === "voice" ? (
                      <Phone className="w-4 h-4 text-[#4fe0b0] shrink-0" />
                    ) : (
                      <Lock className="w-4 h-4 text-[#ffc83d] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold font-mono text-[var(--ink)]">
                        {cmd.label}
                      </div>
                      <div className="text-[11px] text-[var(--ink-soft)] truncate">
                        {cmd.description}
                      </div>
                    </div>
                  </div>
                </button>
              ))
            : peerSuggestions.map((peer, idx) => (
                <button
                  key={peer}
                  type="button"
                  onClick={() => handleSelectPeerSuggestion(peer)}
                  className={`w-full text-left px-3 py-2 rounded-xl flex items-center justify-between gap-2 transition-colors ${
                    idx === selectedPaletteIdx
                      ? "bg-[var(--purple)]/20 text-[var(--ink)]"
                      : "hover:bg-[var(--clay-2)] text-[var(--ink-body)]"
                  }`}
                >
                  <span className="text-xs font-bold font-mono text-[var(--ink)]">
                    {exactCliCommand?.command === "/silent-vc-allow" ? peer : `@${peer}`}
                  </span>
                  <span className="text-[11px] text-[var(--ink-soft)]">
                    {exactCliCommand?.command === "/silent-vc-allow"
                      ? peer === "true"
                        ? "Allow /silent-vc auto-connect"
                        : "Disable /silent-vc auto-connect"
                      : exactCliCommand?.command === "/whisper"
                        ? "Whisper privately"
                        : exactCliCommand?.command === "/silent-vc"
                          ? "Quick auto-connect video call"
                          : peer === "all"
                            ? `Room ${exactCliCommand?.callType} call · notifies new joiners`
                            : `Send direct ${exactCliCommand?.callType} call`}
                  </span>
                </button>
              ))}
        </div>
      )}

      {/* Hidden File Input */}
      <input
        type="file"
        ref={fileInputRef}
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      <form onSubmit={handleSubmit} className="flex gap-2 sm:gap-3 items-center w-full min-w-0">
        {/* Attachment Button */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isProcessing}
          className="p-3 btn-soft shrink-0 text-[var(--purple)] touch-manipulation flex items-center justify-center"
          title="Attach photo"
        >
          <ImageIcon className="w-5 h-5" />
        </button>

        <input
          ref={inputRef}
          type="text"
          value={inputText}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={
            selectedImage
              ? "Add a caption..."
              : "Message or /video-call, /voice-call, /whisper..."
          }
          className="flex-1 min-w-0 field rounded-lg px-4 sm:px-5 py-3 text-[16px] sm:text-sm"
        />

        <button
          type="submit"
          disabled={!canSubmit}
          className="btn-clay btn-pink p-3 flex items-center justify-center shrink-0 touch-manipulation"
        >
          <Send className="w-5 h-5" />
        </button>
      </form>
    </div>
  );
}
