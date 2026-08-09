import React, { useState, useRef } from "react";
import { Send, X, Image as ImageIcon, Loader2, CircleAlert, CornerUpLeft } from "lucide-react";
import Image from "next/image";
import { Message } from "@/types/chat";

interface ChatInputProps {
  onSendMessage: (text: string, imageUrl?: string, isViewOnce?: boolean) => void;
  onTyping: (isTyping: boolean) => void;
  replyTo?: Message | null;
  onCancelReply?: () => void;
}

import { compressImage } from "@/services/mediaService";
export default function ChatInput({
  onSendMessage,
  onTyping,
  replyTo,
  onCancelReply,
}: ChatInputProps) {
  const [inputText, setInputText] = useState("");
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isViewOnce, setIsViewOnce] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [inputError, setInputError] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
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
    setInputText(e.target.value);

    // Notify typing state
    onTyping(true);

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      onTyping(false);
    }, 2000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((inputText.trim() || selectedImage) && !isProcessing) {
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
    <div className="p-2.5 sm:p-4 pb-[max(0.75rem,calc(env(safe-area-inset-bottom)+0.5rem))] bg-gray-900/90 backdrop-blur-md border-t border-gray-800 relative w-full max-w-full min-w-0 z-20">
      {/* Input Error Banner */}
      {inputError && (
        <div className="mb-2 text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg p-2 flex items-center justify-between min-w-0">
          <span className="truncate">{inputError}</span>
          <button onClick={() => setInputError("")} className="hover:text-rose-200 shrink-0 ml-2">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* WhatsApp-Style Reply Preview Bar */}
      {replyTo && (
        <div className="mb-2.5 sm:mb-3 flex items-center justify-between bg-gray-950/90 border border-gray-800 border-l-[3.5px] border-l-indigo-500 rounded-xl px-3 sm:px-3.5 py-2 text-xs text-gray-300 animate-in slide-in-from-bottom-2 duration-200 min-w-0">
          <div className="flex-1 min-w-0 pr-2 sm:pr-3">
            <div className="flex items-center gap-1.5 mb-0.5">
              <CornerUpLeft className="w-3 h-3 text-indigo-400 shrink-0" />
              <span className="font-semibold text-[11px] text-indigo-400 truncate tracking-wide">
                Replying to {replyTo.username}
              </span>
            </div>
            <p className="text-xs text-gray-300 line-clamp-2 break-words [overflow-wrap:anywhere] [word-break:break-word] leading-snug">
              {replyTo.text || (replyTo.imageUrl ? "📷 Photo" : "Message")}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            className="p-1.5 text-gray-400 hover:text-gray-100 hover:bg-gray-800/80 active:scale-95 rounded-lg transition-all shrink-0 ml-1 sm:ml-2 touch-manipulation"
            title="Cancel reply"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Image Preview Bar with WhatsApp View Once (1) Toggle */}
      {(selectedImage || isProcessing) && (
        <div className="mb-2.5 sm:mb-3 flex items-center gap-2.5 sm:gap-3 bg-gray-950/90 border border-indigo-500/30 rounded-2xl p-2 sm:p-2.5 max-w-sm relative animate-in fade-in-50 duration-200">
          <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden bg-gray-800 border border-gray-700 shrink-0 flex items-center justify-center">
            {isProcessing ? (
              <Loader2 className="w-5 h-5 sm:w-6 sm:h-6 text-indigo-400 animate-spin" />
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
            <span className="text-xs font-medium text-gray-200 block truncate">
              {isProcessing ? "Processing photo..." : "Attached photo"}
            </span>
            <span className="text-[10px] text-gray-500 block truncate">
              {isProcessing ? "Optimizing image" : isViewOnce ? "Strict View Once enabled" : "Standard media photo"}
            </span>
          </div>

          {!isProcessing && selectedImage && (
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              {/* WhatsApp View Once (1) Toggle Button */}
              <button
                type="button"
                onClick={() => setIsViewOnce(!isViewOnce)}
                className={`flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-full text-xs font-bold transition-all border touch-manipulation active:scale-95 ${
                  isViewOnce
                    ? "bg-emerald-600/30 text-emerald-400 border-emerald-500/60 shadow-lg shadow-emerald-500/20"
                    : "bg-gray-800 text-gray-400 border-gray-700 hover:text-gray-200"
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
                className="p-1.5 bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white rounded-full transition-colors shrink-0 active:scale-95 touch-manipulation"
                title="Remove photo"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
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
          className="p-2.5 sm:p-3 text-gray-400 hover:text-indigo-400 hover:bg-gray-800/80 active:scale-95 disabled:opacity-50 transition-all rounded-xl border border-gray-800 bg-gray-950 shrink-0 touch-manipulation flex items-center justify-center"
          title="Attach photo"
        >
          <ImageIcon className="w-5 h-5" />
        </button>

        <input
          type="text"
          value={inputText}
          onChange={handleInputChange}
          onPaste={handlePaste}
          placeholder={selectedImage ? "Add a caption..." : "Type a message..."}
          className="flex-1 min-w-0 bg-gray-950 border border-gray-800 rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 text-gray-100 placeholder:text-gray-600 text-[16px] sm:text-sm transition-all"
        />

        <button
          type="submit"
          disabled={!canSubmit}
          className="bg-indigo-600 hover:bg-indigo-700 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed text-white p-2.5 sm:p-3 rounded-xl transition-all flex items-center justify-center shrink-0 shadow-lg shadow-indigo-600/20 touch-manipulation"
        >
          <Send className="w-5 h-5" />
        </button>
      </form>
    </div>
  );
}
