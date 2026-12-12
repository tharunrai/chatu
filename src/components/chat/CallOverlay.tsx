import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  Phone,
  PhoneIncoming,
  PhoneOff,
  Video,
  VideoOff,
  Mic,
  MicOff,
  Maximize2,
  Minimize2,
  Minus,
  ChevronDown,
  X,
  AlertCircle,
} from "lucide-react";
import { ActiveCallState, IncomingCallState, RemotePeerStream } from "@/hooks/useWebRTCCall";
import { CallInfo } from "@/types/chat";

interface CallOverlayProps {
  username: string;
  activeCall: ActiveCallState | null;
  incomingCall: IncomingCallState | null;
  localStream: MediaStream | null;
  remotePeers: RemotePeerStream[];
  isMuted: boolean;
  isCameraOff: boolean;
  callError: string;
  callDurationSeconds: number;
  onClearError: () => void;
  onAnswerCall: (call: CallInfo | IncomingCallState) => void;
  onDeclineCall: (call: CallInfo | IncomingCallState) => void;
  onEndCall: () => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onMaximizedChange?: (maximized: boolean) => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function MediaStreamVideo({
  stream,
  muted,
  mirrored,
  className,
}: {
  stream: MediaStream | null;
  muted?: boolean;
  mirrored?: boolean;
  className?: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted={muted}
      className={`${className || ""} ${mirrored ? "-scale-x-100" : ""}`}
    />
  );
}

function RemoteAudioPlayer({ stream }: { stream: MediaStream }) {
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.srcObject = stream;
    }
  }, [stream]);

  return <audio ref={audioRef} autoPlay playsInline className="hidden" />;
}

export default function CallOverlay({
  username,
  activeCall,
  incomingCall,
  localStream,
  remotePeers,
  isMuted,
  isCameraOff,
  callError,
  callDurationSeconds,
  onClearError,
  onAnswerCall,
  onDeclineCall,
  onEndCall,
  onToggleMute,
  onToggleCamera,
  onMaximizedChange,
}: CallOverlayProps) {
  const [viewMode, setViewMode] = useState<"minimized" | "normal" | "maximized">("normal");

  const updateViewMode = (next: "minimized" | "normal" | "maximized") => {
    setViewMode(next);
    onMaximizedChange?.(next === "maximized");
  };

  useEffect(() => {
    if (viewMode !== "maximized") return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        updateViewMode("normal");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  if (!callError && !incomingCall && !activeCall) {
    return null;
  }

  const isMinimized = viewMode === "minimized";
  const isMaximized = viewMode === "maximized";
  const isSilentTarget = Boolean(
    activeCall?.isSilent && activeCall.caller !== username
  );
  const isSilentViewer = Boolean(
    activeCall?.isSilent && activeCall.caller === username
  );

  return (
    <div
      className={
        isMaximized && activeCall
          ? "mx-2 sm:mx-4 mt-2 mb-1 flex-1 min-h-0 flex flex-col gap-2 z-20"
          : "mx-2 sm:mx-4 mt-2 space-y-2 z-20 shrink-0"
      }
    >
      {/* Call Error Banner */}
      {callError && (
        <div className="px-3.5 py-2.5 clay !rounded-2xl flex items-center justify-between gap-2 bg-[#4a2132] border-[#ff6b6b]/50 pop-in">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-[#ff6b6b] shrink-0" />
            <span className="text-xs sm:text-sm font-semibold text-[#ff9db3] truncate">
              {callError}
            </span>
          </div>
          <button
            type="button"
            onClick={onClearError}
            className="p-1 btn-soft !rounded-lg shrink-0"
            aria-label="Dismiss call error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Incoming Call Toast Banner */}
      {incomingCall && !activeCall && (
        <div className="p-3 sm:p-4 clay !rounded-xl flex flex-wrap items-center justify-between gap-3 pop-in border-[var(--mint)]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-10 h-10 avatar overflow-hidden shrink-0">
              <Image
                src={`https://api.dicebear.com/10.x/notionists/svg?seed=${encodeURIComponent(
                  incomingCall.caller
                )}`}
                alt={incomingCall.caller}
                width={40}
                height={40}
                unoptimized
                className="w-full h-full object-cover"
              />
              <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#4fe0b0] animate-ping" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                {incomingCall.callType === "video" ? (
                  <Video className="w-3.5 h-3.5 text-[var(--purple)] shrink-0" />
                ) : (
                  <PhoneIncoming className="w-3.5 h-3.5 text-[#4fe0b0] shrink-0" />
                )}
                <span className="text-xs sm:text-sm font-bold text-[var(--ink)] truncate">
                  {incomingCall.caller}
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--purple)]/20 text-[var(--purple)]">
                  {incomingCall.targetUser ? "Direct" : "@all"}
                </span>
              </div>
              <p className="text-xs font-medium text-[var(--ink-soft)] truncate">
                Incoming {incomingCall.callType === "video" ? "video" : "voice"} call...
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 ml-auto">
            <button
              type="button"
              onClick={() => onDeclineCall(incomingCall)}
              className="px-3.5 py-2 text-xs font-bold btn-clay btn-coral !rounded-xl flex items-center gap-1.5 touch-manipulation"
            >
              <PhoneOff className="w-3.5 h-3.5" />
              <span>Decline</span>
            </button>
            <button
              type="button"
              onClick={() => onAnswerCall(incomingCall)}
              className="px-4 py-2 text-xs font-bold btn-clay !rounded-xl flex items-center gap-1.5 touch-manipulation"
              style={{ "--c": "#27b887" } as React.CSSProperties}
            >
              {incomingCall.callType === "video" ? (
                <Video className="w-3.5 h-3.5" />
              ) : (
                <Phone className="w-3.5 h-3.5" />
              )}
              <span>Answer</span>
            </button>
          </div>
        </div>
      )}

      {/* Active Call Stage */}
      {activeCall && (
        <div
          className={
            isMaximized
              ? "clay !rounded-xl p-3 sm:p-4 pop-in flex-1 min-h-0 flex flex-col"
              : "clay !rounded-xl p-3 sm:p-4 pop-in"
          }
        >
          {/* Keep remote audio playing for voice calls and minimized video calls */}
          {(activeCall.callType === "voice" || isMinimized) &&
            remotePeers.map((peer) => (
              <RemoteAudioPlayer key={peer.username} stream={peer.stream} />
            ))}

          {/* Top Call Bar */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-2.5 h-2.5 rounded-full bg-[#4fe0b0] animate-pulse shrink-0" />
              <div className="flex items-center gap-1.5 min-w-0">
                {activeCall.callType === "video" ? (
                  <Video className="w-4 h-4 text-[var(--purple)] shrink-0" />
                ) : (
                  <Phone className="w-4 h-4 text-[#4fe0b0] shrink-0" />
                )}
                <span className="text-xs sm:text-sm font-bold text-[var(--ink)] truncate">
                  {isSilentTarget
                    ? `Sharing camera with @${activeCall.caller}`
                    : isSilentViewer
                      ? `Quick VC (@${activeCall.targetUser})`
                      : activeCall.callType === "video"
                        ? "Video Call"
                        : "Voice Call"}
                </span>
              </div>
              <span className="text-xs font-semibold px-2.5 py-0.5 pill text-[var(--ink-soft)]">
                {remotePeers.length > 0
                  ? `${formatDuration(callDurationSeconds)} · ${remotePeers.length + 1} in call`
                  : activeCall.targetUser
                    ? `Ringing @${activeCall.targetUser}...`
                    : "Ringing room..."}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onToggleMute}
                title={isMuted ? "Unmute microphone" : "Mute microphone"}
                className={`p-2 sm:px-3 sm:py-2 text-xs font-bold flex items-center gap-1.5 touch-manipulation ${
                  isMuted ? "btn-clay btn-coral !rounded-xl" : "btn-soft"
                }`}
              >
                {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span className="hidden sm:inline">{isMuted ? "Muted" : "Mic"}</span>
              </button>

              {activeCall.callType === "video" && !isSilentViewer && (
                <button
                  type="button"
                  onClick={onToggleCamera}
                  title={isCameraOff ? "Turn camera on" : "Turn camera off"}
                  className={`p-2 sm:px-3 sm:py-2 text-xs font-bold flex items-center gap-1.5 touch-manipulation ${
                    isCameraOff ? "btn-clay btn-coral !rounded-xl" : "btn-soft"
                  }`}
                >
                  {isCameraOff ? (
                    <VideoOff className="w-4 h-4" />
                  ) : (
                    <Video className="w-4 h-4" />
                  )}
                  <span className="hidden sm:inline">
                    {isCameraOff ? "Cam Off" : "Cam"}
                  </span>
                </button>
              )}

              {/* Minimize / Restore Docked View */}
              <button
                type="button"
                onClick={() => updateViewMode(isMinimized ? "normal" : "minimized")}
                title={isMinimized ? "Restore call view" : "Minimize call"}
                aria-label={isMinimized ? "Restore call view" : "Minimize call"}
                className="p-2 btn-soft touch-manipulation"
              >
                {isMinimized ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <Minus className="w-4 h-4" />
                )}
              </button>

              {/* Maximize / Exit Fullscreen */}
              <button
                type="button"
                onClick={() => updateViewMode(isMaximized ? "normal" : "maximized")}
                title={isMaximized ? "Restore chat view" : "Maximize to chatbox"}
                aria-label={isMaximized ? "Restore chat view" : "Maximize to chatbox"}
                className="p-2 btn-soft touch-manipulation"
              >
                {isMaximized ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={onEndCall}
                className="px-3.5 py-2 text-xs font-bold btn-clay btn-coral !rounded-xl flex items-center gap-1.5 touch-manipulation"
              >
                <PhoneOff className="w-4 h-4" />
                <span className="hidden sm:inline">End</span>
              </button>
            </div>
          </div>

          {/* Expanded / Maximized Media Stage (hidden for silent-vc target so only a compact notification bar shows) */}
          {!isMinimized && !isSilentTarget && (
            <div className={isMaximized ? "mt-4 flex-1 min-h-0 flex items-center justify-center" : "mt-3"}>
              {activeCall.callType === "video" ? (
                <div
                  className={`relative w-full ${
                    isMaximized ? "h-full max-w-6xl mx-auto" : ""
                  }`}
                >
                  {remotePeers.length === 1 ? (
                    <>
                      {/* 1-on-1 Main Stage: Remote Peer */}
                      <div
                        className={`relative rounded-xl overflow-hidden bg-[var(--field-bg)] border border-[var(--rim)] ${
                          isMaximized
                            ? "h-full w-full"
                            : "aspect-video max-h-[340px] w-full mx-auto"
                        }`}
                      >
                        <MediaStreamVideo
                          stream={remotePeers[0].stream}
                          className="w-full h-full object-contain"
                        />
                        <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-md bg-black/65 backdrop-blur-sm text-white text-[11px] font-bold flex items-center gap-1.5">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              remotePeers[0].connectionState === "connected"
                                ? "bg-[#4fe0b0]"
                                : "bg-[#ffc83d] animate-pulse"
                            }`}
                          />
                          <span>{remotePeers[0].username}</span>
                        </div>
                      </div>

                      {/* 1-on-1 Floating Corner PiP: Local Video Preview (hidden when viewing one-way silent-vc) */}
                      {!isSilentViewer && (
                        <div
                          className={`absolute bottom-2.5 right-2.5 z-10 aspect-video rounded-lg overflow-hidden bg-[var(--field-bg)] border border-[var(--purple)] shadow-lg ${
                            isMaximized ? "w-28 sm:w-40 md:w-48" : "w-24 sm:w-32"
                          }`}
                        >
                          {isCameraOff ? (
                            <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-[var(--ink-soft)]">
                              <VideoOff className="w-4 h-4" />
                              <span className="text-[10px] font-semibold">Off</span>
                            </div>
                          ) : (
                            <MediaStreamVideo
                              stream={localStream}
                              muted
                              mirrored
                              className="w-full h-full object-contain"
                            />
                          )}
                          <div className="absolute bottom-1 left-1.5 px-1.5 py-0.5 rounded bg-black/65 backdrop-blur-sm text-white text-[9px] sm:text-[10px] font-bold">
                            You
                          </div>
                        </div>
                      )}
                    </>
                  ) : remotePeers.length > 1 ? (
                    /* Group Call (3+ people): Equal Grid for Everyone */
                    <div
                      className={`grid gap-2.5 w-full ${
                        isMaximized ? "h-full auto-rows-fr" : ""
                      } ${
                        remotePeers.length + 1 <= 4
                          ? "grid-cols-2"
                          : "grid-cols-2 sm:grid-cols-3"
                      }`}
                    >
                      {remotePeers.map((peer) => (
                        <div
                          key={peer.username}
                          className={`relative rounded-xl overflow-hidden bg-[var(--field-bg)] border border-[var(--rim)] ${
                            isMaximized ? "min-h-[160px] h-full" : "aspect-video"
                          }`}
                        >
                          <MediaStreamVideo
                            stream={peer.stream}
                            className="w-full h-full object-contain"
                          />
                          <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-md bg-black/65 backdrop-blur-sm text-white text-[11px] font-bold flex items-center gap-1.5">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                peer.connectionState === "connected"
                                  ? "bg-[#4fe0b0]"
                                  : "bg-[#ffc83d] animate-pulse"
                              }`}
                            />
                            <span>{peer.username}</span>
                          </div>
                        </div>
                      ))}

                      {/* Local Tile in Equal Grid */}
                      <div
                        className={`relative rounded-xl overflow-hidden bg-[var(--field-bg)] border border-[var(--purple)] ${
                          isMaximized ? "min-h-[160px] h-full" : "aspect-video"
                        }`}
                      >
                        {isCameraOff ? (
                          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[var(--ink-soft)]">
                            <VideoOff className="w-6 h-6" />
                            <span className="text-xs font-semibold">Camera Off</span>
                          </div>
                        ) : (
                          <MediaStreamVideo
                            stream={localStream}
                            muted
                            mirrored
                            className="w-full h-full object-contain"
                          />
                        )}
                        <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-md bg-black/65 backdrop-blur-sm text-white text-[11px] font-bold">
                          {username} (You)
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Waiting / Ringing: Center Local Preview */
                    <div
                      className={`relative rounded-xl overflow-hidden bg-[var(--field-bg)] border border-[var(--purple)] mx-auto ${
                        isMaximized
                          ? "h-full max-w-4xl w-full"
                          : "aspect-video max-w-sm w-full"
                      }`}
                    >
                      {isCameraOff ? (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[var(--ink-soft)]">
                          <VideoOff className="w-6 h-6" />
                          <span className="text-xs font-semibold">Camera Off</span>
                        </div>
                      ) : (
                        <MediaStreamVideo
                          stream={localStream}
                          muted
                          mirrored
                          className="w-full h-full object-contain"
                        />
                      )}
                      <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-sm text-white text-[11px] font-bold">
                        {username} (You)
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* Voice Call Avatar Stage */
                <div
                  className={`flex flex-wrap items-center justify-center ${
                    isMaximized ? "gap-8 py-8" : "gap-4 py-2"
                  }`}
                >
                  <div className="flex flex-col items-center gap-2">
                    <div
                      className={`${
                        isMaximized ? "w-20 h-20" : "w-12 h-12"
                      } avatar overflow-hidden ${
                        !isMuted ? "ring-2 ring-[#4fe0b0]" : "opacity-75"
                      }`}
                    >
                      <Image
                        src={`https://api.dicebear.com/10.x/notionists/svg?seed=${encodeURIComponent(
                          username
                        )}`}
                        alt={username}
                        width={isMaximized ? 80 : 48}
                        height={isMaximized ? 80 : 48}
                        unoptimized
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <span
                      className={`${
                        isMaximized ? "text-sm" : "text-[11px]"
                      } font-bold text-[var(--ink-soft)]`}
                    >
                      {username} (You)
                    </span>
                  </div>

                  {remotePeers.map((peer) => (
                    <div key={peer.username} className="flex flex-col items-center gap-2">
                      <div
                        className={`${
                          isMaximized ? "w-20 h-20" : "w-12 h-12"
                        } avatar overflow-hidden ring-2 ring-[#4fe0b0] animate-pulse`}
                      >
                        <Image
                          src={`https://api.dicebear.com/10.x/notionists/svg?seed=${encodeURIComponent(
                            peer.username
                          )}`}
                          alt={peer.username}
                          width={isMaximized ? 80 : 48}
                          height={isMaximized ? 80 : 48}
                          unoptimized
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span
                        className={`${
                          isMaximized ? "text-sm" : "text-[11px]"
                        } font-bold text-[var(--ink)]`}
                      >
                        {peer.username}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
