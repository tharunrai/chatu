import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { CornerUpLeft, X, ZoomIn, Eye } from "lucide-react";
import { Message } from "@/types/chat";

interface ChatAreaProps {
  messages: Message[];
  typingUsersCount: number;
  onReplyToMessage?: (message: Message) => void;
  onMarkViewOnceOpened?: (messageId: string) => void;
}

export default function ChatArea({
  messages,
  typingUsersCount,
  onReplyToMessage,
  onMarkViewOnceOpened,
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
              <span className="text-xs text-gray-500 bg-gray-950/60 px-3 py-1 rounded-full border border-gray-800 max-w-[90%] text-center break-words [overflow-wrap:anywhere] [word-break:break-word]">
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
                  className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-gray-800 border border-gray-700/80 object-cover"
                />
              </div>
            )}
            <div
              className={`flex flex-col max-w-[88%] sm:max-w-[75%] md:max-w-[60%] min-w-0 ${
                msg.isSelf ? "items-end" : "items-start"
              }`}
            >
              <div className="flex items-center gap-1.5 sm:gap-2 mb-1 px-1 max-w-full min-w-0">
                <span className="text-xs text-gray-500 truncate max-w-[120px]">{msg.username}</span>
                {/* Dedicated Reply Button (Touch-optimized for mobile) */}
                {onReplyToMessage && (
                  <button
                    type="button"
                    onClick={() => onReplyToMessage(msg)}
                    title="Reply to message"
                    className="p-1 text-gray-500 hover:text-indigo-400 active:text-indigo-300 opacity-90 sm:opacity-0 group-hover:opacity-100 transition-opacity rounded-md hover:bg-gray-800/60 active:scale-90 touch-manipulation shrink-0"
                  >
                    <CornerUpLeft className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div
                onDoubleClick={() => onReplyToMessage?.(msg)}
                title="Double-click or tap arrow to reply"
                className={`p-3 sm:p-3.5 rounded-2xl transition-all hover:brightness-110 active:scale-[0.99] max-w-full min-w-0 overflow-hidden ${
                  msg.isSelf
                    ? "bg-indigo-600 text-white rounded-tr-sm"
                    : "bg-gray-800 text-gray-100 rounded-tl-sm border border-gray-700/50"
                }`}
              >
                {/* WhatsApp-Style Reply Box */}
                {msg.replyTo && (
                  <div
                    className={`text-xs mb-2.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg border-l-[3.5px] text-left max-w-full min-w-0 overflow-hidden ${
                      msg.isSelf
                        ? "bg-black/25 border-indigo-200 text-indigo-100"
                        : "bg-gray-950/60 border-indigo-400 text-gray-300"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-1">
                      <CornerUpLeft className={`w-3 h-3 ${msg.isSelf ? "text-indigo-200" : "text-indigo-400"} shrink-0`} />
                      <span className={`font-semibold text-[11px] truncate tracking-wide ${
                        msg.isSelf ? "text-indigo-100" : "text-indigo-400"
                      }`}>
                        {msg.replyTo.username}
                      </span>
                    </div>
                    <p className={`text-xs leading-snug line-clamp-2 break-words [overflow-wrap:anywhere] [word-break:break-word] ${
                      msg.isSelf ? "text-indigo-100/90" : "text-gray-300"
                    }`}>
                      {msg.replyTo.text || "📷 Photo"}
                    </p>
                  </div>
                )}

                {/* WhatsApp-Style View Once Message Pill */}
                {msg.isViewOnce ? (
                  <div className="mb-2">
                    {msg.isOpened || !msg.imageUrl ? (
                      <div className="flex items-center gap-2 px-3 py-2 bg-gray-950/60 border border-gray-800 rounded-xl text-gray-400 text-xs select-none">
                        <span className="w-5 h-5 rounded-full bg-gray-800 border border-gray-700 flex items-center justify-center font-bold text-[10px] text-gray-400">
                          1
                        </span>
                        <span className="font-medium text-gray-400">Opened</span>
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
                        className="flex items-center gap-2.5 px-3.5 py-2.5 bg-emerald-950/60 border border-emerald-500/40 hover:bg-emerald-900/60 rounded-xl text-emerald-300 text-xs font-semibold transition-all group/vo active:scale-95 shadow-lg shadow-emerald-950/40"
                      >
                        <span className="w-5 h-5 rounded-full bg-emerald-500/20 border border-emerald-500/60 flex items-center justify-center font-bold text-[10px] text-emerald-300">
                          1
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Eye className="w-3.5 h-3.5 text-emerald-400" /> Photo
                        </span>
                      </button>
                    )}
                  </div>
                ) : (
                  /* Standard Image Display */
                  msg.imageUrl && (
                    <div className="mb-2 relative rounded-xl overflow-hidden group/img cursor-pointer bg-gray-950/40 border border-black/10">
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

                {/* Message Text Caption */}
                {msg.text && (
                  <p className="text-sm leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere] [word-break:break-word] max-w-full">
                    {msg.text}
                  </p>
                )}
              </div>

              <span className="text-[10px] text-gray-600 mt-1 mr-1">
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
                  className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-indigo-950 border border-indigo-500/50 object-cover"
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
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200"
          onClick={handleCloseLightbox}
        >
          <button
            type="button"
            onClick={handleCloseLightbox}
            className="absolute top-3 right-3 sm:top-4 sm:right-4 text-gray-400 hover:text-white p-2.5 sm:p-3 bg-gray-900/90 hover:bg-gray-800 rounded-full transition-colors z-50 flex items-center gap-1 text-xs active:scale-95 touch-manipulation"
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
              className="max-w-full max-h-[90vh] object-contain rounded-2xl shadow-2xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}
