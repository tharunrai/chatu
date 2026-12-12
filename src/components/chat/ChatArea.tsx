import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { CornerUpLeft, X, ZoomIn, Eye, Phone, Video, PhoneOff, Lock } from "lucide-react";
import { CallInfo, Message } from "@/types/chat";

interface ChatAreaProps {
  messages: Message[];
  typingUsersCount: number;
  currentUsername?: string;
  activeCallId?: string | null;
  onReplyToMessage?: (message: Message) => void;
  onMarkViewOnceOpened?: (messageId: string) => void;
  onAnswerCall?: (call: CallInfo) => void;
  onDeclineCall?: (call: CallInfo) => void;
  onEndCall?: () => void;
}

export default function ChatArea({
  messages,
  typingUsersCount,
  currentUsername,
  activeCallId,
  onReplyToMessage,
  onMarkViewOnceOpened,
  onAnswerCall,
  onDeclineCall,
  onEndCall,
}: ChatAreaProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [activeLightboxMessage, setActiveLightboxMessage] = useState<{
    id: string;
    url: string | null;
    isViewOnce?: boolean;
  } | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typingUsersCount]);

  const handleCloseLightbox = () => {
    if (activeLightboxMessage?.isViewOnce && activeLightboxMessage.id && onMarkViewOnceOpened) {
      onMarkViewOnceOpened(activeLightboxMessage.id);
    }
    setActiveLightboxMessage(null);
  };

  return (
    <div className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-6 space-y-3 sm:space-y-4 relative w-full min-w-0 overscroll-contain">
      {messages.map((msg) => {
        if (msg.username === "System") {
          return (
            <div key={msg.id} className="flex justify-center my-3 sm:my-4 w-full min-w-0">
              <span className="text-xs font-semibold text-[var(--ink-soft)] bg-[var(--clay-2)] px-4 py-1.5 rounded-full shadow-[0_3px_0_var(--ledge)] max-w-[90%] text-center break-words [overflow-wrap:anywhere] [word-break:break-word]">
                {msg.text}
              </span>
            </div>
          );
        }

        return (
          <div
            key={msg.id}
            className={`flex items-start gap-2 sm:gap-2.5 group w-full min-w-0 ${msg.isSelf ? "justify-end" : "justify-start"}`}
          >
            {!msg.isSelf && (
              <div className="shrink-0 mt-3.5 sm:mt-5">
                <Image
                  src={`https://api.dicebear.com/10.x/notionists/svg?seed=${encodeURIComponent(msg.username)}`}
                  alt={msg.username}
                  width={40}
                  height={40}
                  unoptimized
                  className="w-8 h-8 sm:w-10 sm:h-10 avatar [--ring:var(--rim)] object-cover"
                />
              </div>
            )}
            <div
              className={`flex flex-col max-w-[88%] sm:max-w-[75%] md:max-w-[60%] min-w-0 ${
                msg.isSelf ? "items-end" : "items-start"
              }`}
            >
              <div className="flex items-center gap-1.5 sm:gap-2 mb-1 px-1 max-w-full min-w-0">
                <span className="text-xs font-bold text-[var(--ink-soft)] truncate max-w-[120px]">{msg.username}</span>
                {/* Dedicated Reply Button (hidden for private whispers to prevent accidental public quotes) */}
                {onReplyToMessage && !msg.whisperTo && (
                  <button
                    type="button"
                    onClick={() => onReplyToMessage(msg)}
                    title="Reply to message"
                    className="p-1 text-[var(--muted)] hover:text-[var(--purple)] opacity-90 sm:opacity-0 group-hover:opacity-100 transition-opacity rounded-lg active:scale-90 touch-manipulation shrink-0"
                  >
                    <CornerUpLeft className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div
                onDoubleClick={() => {
                  if (!msg.whisperTo) onReplyToMessage?.(msg);
                }}
                title={msg.whisperTo ? "Private whisper" : "Double-click or tap arrow to reply"}
                className={`p-3 sm:p-3.5 transition-transform hover:-translate-y-0.5 active:scale-[0.99] max-w-full min-w-0 overflow-hidden ${
                  msg.isSelf
                    ? "bubble-self"
                    : "bubble-other"
                } ${msg.whisperTo ? "ring-2 ring-[#ffc83d]/70" : ""}`}
              >
                {/* Silent Whisper Badge */}
                {msg.whisperTo && (
                  <div className="mb-1.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/25 text-[#ffc83d] text-[10px] font-bold tracking-wide">
                    <Lock className="w-3 h-3 shrink-0" />
                    <span>
                      {msg.isSelf
                        ? `Whisper to @${msg.whisperTo}`
                        : `Whisper from @${msg.username} (only you)`}
                    </span>
                  </div>
                )}
                {/* WhatsApp-Style Reply Box */}
                {msg.replyTo && (
                  <div
                    className={`text-xs mb-2.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg border-l-[3.5px] text-left max-w-full min-w-0 overflow-hidden ${
                      msg.isSelf
                        ? "bg-[var(--clay-2)]/25 border-white text-white"
                        : "bg-[var(--purple)]/10 border-[var(--purple)] text-[var(--ink)]"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-1">
                      <CornerUpLeft className={`w-3 h-3 ${msg.isSelf ? "text-white" : "text-[var(--purple)]"} shrink-0`} />
                      <span className={`font-semibold text-[11px] truncate tracking-wide ${
                        msg.isSelf ? "text-white" : "text-[var(--purple)]"
                      }`}>
                        {msg.replyTo.username}
                      </span>
                    </div>
                    <p className={`text-xs leading-snug line-clamp-2 break-words [overflow-wrap:anywhere] [word-break:break-word] ${
                      msg.isSelf ? "text-white/90" : "text-[var(--ink-body)]"
                    }`}>
                      {msg.replyTo.text || "📷 Photo"}
                    </p>
                  </div>
                )}

                {/* WhatsApp-Style View Once Message Pill */}
                {msg.isViewOnce ? (
                  <div className="mb-2">
                    {msg.isOpened || !msg.imageUrl ? (
                      <div className="flex items-center gap-2 px-3 py-2 bg-white/10 rounded-xl text-current opacity-70 text-xs select-none">
                        <span className="w-5 h-5 rounded-full bg-[var(--clay-2)]/40 flex items-center justify-center font-bold text-[10px]">
                          1
                        </span>
                        <span className="font-semibold">Opened</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setActiveLightboxMessage({
                            id: msg.id,
                            url: msg.imageUrl ?? null,
                            isViewOnce: true,
                          })
                        }
                        className="flex items-center gap-2.5 px-3.5 py-2.5 btn-clay btn-mint !rounded-xl text-xs"
                      >
                        <span className="w-5 h-5 rounded-full bg-[var(--clay-2)]/30 flex items-center justify-center font-bold text-[10px]">
                          1
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Eye className="w-3.5 h-3.5" /> Photo
                        </span>
                      </button>
                    )}
                  </div>
                ) : (
                  /* Standard Image Display */
                  msg.imageUrl && (
                    <div className="mb-2 relative rounded-xl overflow-hidden group/img cursor-pointer bg-black/20">
                      <div
                        className="relative max-h-72 w-full flex justify-center items-center overflow-hidden rounded-xl"
                        onClick={() =>
                          setActiveLightboxMessage({
                            id: msg.id,
                            url: msg.imageUrl ?? null,
                            isViewOnce: false,
                          })
                        }
                      >
                        <img
                          src={msg.imageUrl}
                          alt="Shared media"
                          className="max-h-72 w-auto max-w-full object-contain rounded-xl transition-transform duration-300 group-hover/img:scale-105"
                        />
                        <div className="absolute inset-0 bg-black/30 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                          <span className="bg-black/60 text-white text-xs px-3 py-1.5 rounded-full flex items-center gap-1.5 backdrop-blur-sm">
                            <ZoomIn className="w-3.5 h-3.5" /> Enlarge
                          </span>
                        </div>
                      </div>
                    </div>
                  )
                )}

                {/* In-Chat Call Request Card */}
                {msg.call && (
                  <div className="mb-1.5 p-3 rounded-2xl bg-black/15 border border-white/15 min-w-[210px] sm:min-w-[250px] space-y-2.5">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          msg.call.status === "ringing" || msg.call.status === "active"
                            ? "bg-[#4fe0b0]/20 text-[#4fe0b0]"
                            : "bg-white/10 text-current opacity-70"
                        }`}
                      >
                        {msg.call.callType === "video" ? (
                          <Video className="w-4 h-4" />
                        ) : (
                          <Phone className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold truncate">
                          {msg.call.callType === "video" ? "Video Call Request" : "Voice Call Request"}
                        </div>
                        <div className="text-[11px] opacity-80 truncate">
                          {msg.call.targetUser
                            ? `Direct to @${msg.call.targetUser}`
                            : "@all · Room call"}
                          {" · "}
                          {msg.call.status === "ringing" && "Ringing..."}
                          {msg.call.status === "active" &&
                            `In call${
                              msg.call.participants?.length
                                ? ` (${msg.call.participants.length})`
                                : ""
                            }`}
                          {msg.call.status === "declined" && "Declined"}
                          {msg.call.status === "ended" && "Ended"}
                        </div>
                      </div>
                    </div>

                    {/* Call Action Buttons */}
                    {activeCallId === msg.call.callId ? (
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] font-bold text-[#4fe0b0]">
                          Connected
                        </span>
                        {onEndCall && (
                          <button
                            type="button"
                            onClick={onEndCall}
                            className="px-3 py-1.5 text-xs font-bold btn-clay btn-coral !rounded-xl flex items-center gap-1.5 touch-manipulation"
                          >
                            <PhoneOff className="w-3.5 h-3.5" />
                            <span>End Call</span>
                          </button>
                        )}
                      </div>
                    ) : (msg.call.status === "ringing" || msg.call.status === "active") &&
                      !msg.isSelf &&
                      (!msg.call.targetUser || msg.call.targetUser === currentUsername) ? (
                      <div className="flex items-center gap-2 pt-1">
                        {onAnswerCall && (
                          <button
                            type="button"
                            onClick={() => onAnswerCall(msg.call!)}
                            className="flex-1 px-3 py-1.5 text-xs font-bold btn-clay !rounded-xl flex items-center justify-center gap-1.5 touch-manipulation"
                            style={{ "--c": "#27b887" } as React.CSSProperties}
                          >
                            {msg.call.callType === "video" ? (
                              <Video className="w-3.5 h-3.5" />
                            ) : (
                              <Phone className="w-3.5 h-3.5" />
                            )}
                            <span>{msg.call.status === "active" ? "Join" : "Answer"}</span>
                          </button>
                        )}
                        {msg.call.status === "ringing" && onDeclineCall && (
                          <button
                            type="button"
                            onClick={() => onDeclineCall(msg.call!)}
                            className="px-3 py-1.5 text-xs font-bold btn-clay btn-coral !rounded-xl flex items-center gap-1 touch-manipulation"
                          >
                            <PhoneOff className="w-3.5 h-3.5" />
                            <span>Decline</span>
                          </button>
                        )}
                      </div>
                    ) : msg.isSelf && msg.call.status === "ringing" ? (
                      <div className="text-[11px] opacity-75 font-medium">
                        Waiting for answer...
                      </div>
                    ) : null}
                  </div>
                )}

                {/* Message Text Caption */}
                {msg.text && !msg.call && (
                  <p className="text-sm leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere] [word-break:break-word] max-w-full">
                    {msg.text}
                  </p>
                )}
              </div>

              <span className="text-[10px] font-semibold text-[var(--muted)] mt-1.5 mx-1">
                {new Date(msg.timestamp).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
            {msg.isSelf && (
              <div className="shrink-0 mt-3.5 sm:mt-5">
                <Image
                  src={`https://api.dicebear.com/10.x/notionists/svg?seed=${encodeURIComponent(msg.username)}`}
                  alt={msg.username}
                  width={40}
                  height={40}
                  unoptimized
                  className="w-8 h-8 sm:w-10 sm:h-10 avatar [--ring:var(--purple)] object-cover"
                />
              </div>
            )}
          </div>
        );
      })}

      <div ref={messagesEndRef} />

      {/* Fullscreen Lightbox Modal */}
      {activeLightboxMessage && activeLightboxMessage.url && (
        <div
          className="fixed inset-0 z-50 bg-[#120d24]/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200"
          onClick={handleCloseLightbox}
        >
          <button
            type="button"
            onClick={handleCloseLightbox}
            className="absolute top-3 right-3 sm:top-4 sm:right-4 p-2.5 sm:p-3 btn-clay btn-coral !rounded-full z-50 flex items-center touch-manipulation"
            title="Close image"
          >
            <X className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>

          <div
            className="relative max-w-4xl max-h-[90vh] w-full h-full flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={activeLightboxMessage.url}
              alt="Fullscreen shared view"
              className="max-w-full max-h-[90vh] object-contain rounded-3xl shadow-[0_0_0_6px_var(--rim)]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
