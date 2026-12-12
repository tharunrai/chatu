import React, { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { Users, Phone, Video } from "lucide-react";
import ThemePicker from "./ThemePicker";
import { CallType } from "@/types/chat";

interface ChatHeaderProps {
  roomId: string;
  username: string;
  activeUsers: string[];
  typingUsers: Set<string>;
  isConnected: boolean;
  isInCall?: boolean;
  silentVcAllowed?: boolean;
  onToggleSilentVcAllowed?: () => void;
  onStartCall?: (callType: CallType) => void;
  onLeave: () => void;
}

export default function ChatHeader({
  roomId,
  username,
  activeUsers,
  typingUsers,
  isConnected,
  isInCall,
  silentVcAllowed,
  onToggleSilentVcAllowed,
  onStartCall,
  onLeave,
}: ChatHeaderProps) {
  const [showUsersPopover, setShowUsersPopover] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setShowUsersPopover(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, []);

  const getTypingText = () => {
    const users = Array.from(typingUsers);
    if (users.length === 0) return null;
    if (users.length === 1) return `${users[0]} is typing...`;
    if (users.length === 2) return `${users[0]} and ${users[1]} are typing...`;
    return `${users[0]}, ${users[1]} and ${users.length - 2} others are typing...`;
  };

  return (
    <header className="mx-2 sm:mx-4 mt-[max(0.5rem,env(safe-area-inset-top))] px-3 sm:px-5 py-2.5 sm:py-3 clay !rounded-xl flex items-center justify-between max-w-full min-w-0 z-20">
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        {/* Room Shapes Avatar */}
        <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg overflow-hidden bg-[var(--clay-2)] shadow-[0_2px_0_var(--ledge),0_0_0_2px_var(--rim)] shrink-0">
          <Image
            src={`https://api.dicebear.com/10.x/shape-grid/svg?seed=${encodeURIComponent(roomId)}`}
            alt={roomId}
            width={40}
            height={40}
            unoptimized
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex flex-col min-w-0">
          <h2 className="font-bold gradient-text flex items-center gap-2 min-w-0">
            <span className="truncate max-w-[130px] sm:max-w-xs md:max-w-md text-lg">{roomId}</span>
          </h2>
          {typingUsers.size > 0 ? (
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="flex gap-0.5 mt-1 shrink-0">
                <span className="w-1 h-1 bg-[var(--purple)] rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                <span className="w-1 h-1 bg-[var(--purple)]/70 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                <span className="w-1 h-1 bg-[var(--purple)]/40 rounded-full animate-bounce"></span>
              </div>
              <span className="text-xs font-semibold text-[var(--purple)] truncate max-w-[140px] sm:max-w-xs">{getTypingText()}</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
              <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${isConnected ? "bg-[#4fe0b0] shadow-[0_0_0_3px_rgba(79,224,176,0.3)]" : "bg-[#ff6b6b]"}`}></div>
              <span className="text-xs font-medium text-[var(--ink-soft)] truncate">
                {isConnected ? `${activeUsers.length} members` : "Connecting..."}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {silentVcAllowed && (
          <button
            type="button"
            onClick={onToggleSilentVcAllowed}
            title="Auto-VC is enabled (/silent-vc-allow true). Click to disable."
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold pill text-[#10b981] border-[#10b981]/40 touch-manipulation"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#10b981]" />
            <span>Auto-VC On</span>
          </button>
        )}

        {/* Voice & Video Call Triggers */}
        {onStartCall && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onStartCall("voice")}
              disabled={!isConnected || isInCall}
              title="Start @all voice call (/voice-call @all)"
              aria-label="Start voice call"
              className="p-2 btn-soft text-[#4fe0b0] disabled:opacity-40 touch-manipulation"
            >
              <Phone className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onStartCall("video")}
              disabled={!isConnected || isInCall}
              title="Start @all video call (/video-call @all)"
              aria-label="Start video call"
              className="p-2 btn-soft text-[var(--purple)] disabled:opacity-40 touch-manipulation"
            >
              <Video className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Active Users Button & Popover (Click & Touch Enabled) */}
        <div className="relative" ref={popoverRef}>
          <button
            type="button"
            onClick={() => setShowUsersPopover((prev) => !prev)}
            aria-label="Toggle active users list"
            className="px-3 py-2 btn-soft flex items-center gap-2 touch-manipulation"
          >
            <Users className="w-4 h-4 text-[var(--purple)]" />
            <span className="text-xs font-bold text-[var(--ink)]">{activeUsers.length}</span>
          </button>

          {showUsersPopover && (
            <div className="absolute top-full right-0 mt-3 w-60 p-4 clay !rounded-xl z-30 pop-in">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-[var(--ink-soft)] uppercase tracking-wider">
                  Active Users ({activeUsers.length})
                </h3>
                <span className="text-[10px] font-bold text-white bg-[#4fe0b0] px-2 py-0.5 rounded-full">LIVE</span>
              </div>
              <ul className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {activeUsers.map((u) => (
                  <li key={u} className="text-sm font-semibold text-[var(--ink)] flex items-center gap-2">
                    <div className="w-7 h-7 avatar overflow-hidden shrink-0">
                      <Image
                        src={`https://api.dicebear.com/10.x/notionists/svg?seed=${encodeURIComponent(
                          u
                        )}`}
                        alt={u}
                        width={24}
                        height={24}
                        unoptimized
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <span className="truncate max-w-[120px] inline-block">{u}</span>
                    {u === username && <span className="text-[var(--muted)] text-xs shrink-0">(You)</span>}
                    <span className="w-2 h-2 rounded-full bg-[#4fe0b0] ml-auto shrink-0"></span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Current User Badge */}
        <div className="hidden sm:flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 pill">
          <div className="w-7 h-7 avatar overflow-hidden shrink-0">
            <Image
              src={`https://api.dicebear.com/10.x/notionists/svg?seed=${encodeURIComponent(
                username
              )}`}
              alt={username}
              width={24}
              height={24}
              unoptimized
              className="w-full h-full object-cover"
            />
          </div>
          <span className="text-xs font-bold text-[var(--ink)] max-w-[100px] truncate">{username}</span>
        </div>

        <ThemePicker />

        <button
          onClick={onLeave}
          className="px-3.5 py-2 text-xs sm:text-sm font-semibold btn-soft hover:!text-rose-400 hover:!border-rose-500/40 !rounded-lg touch-manipulation"
        >
          Leave
        </button>
      </div>
    </header>
  );
}
