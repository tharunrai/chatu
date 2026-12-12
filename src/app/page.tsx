"use client";

import { useState, useCallback } from "react";
import Image from "next/image";
import { AlertCircle } from "lucide-react";
import RecentRooms from "@/components/chat/RecentRooms";
import JoinRoomForm from "@/components/chat/JoinRoomForm";
import JoinRoomModal from "@/components/chat/JoinRoomModal";
import ChatHeader from "@/components/chat/ChatHeader";
import ChatArea from "@/components/chat/ChatArea";
import ChatInput from "@/components/chat/ChatInput";
import CallOverlay from "@/components/chat/CallOverlay";
import ThemePicker from "@/components/chat/ThemePicker";
import { useRecentRooms } from "@/hooks/useRecentRooms";
import { useChat } from "@/hooks/useChat";
import { useWebRTCCall } from "@/hooks/useWebRTCCall";
import { RecentRoom } from "@/types/chat";

export default function ChatApp() {
  const [session, setSession] = useState<{
    username: string;
    roomId: string;
    password: string;
    attempt: number;
  } | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [isCallMaximized, setIsCallMaximized] = useState(false);
  const [modalSeed, setModalSeed] = useState<{ username: string; roomId: string }>({
    username: "",
    roomId: "",
  });

  const { recentRooms, saveRecentRoom, deleteRecentRoom } = useRecentRooms();

  const handleJoinSuccess = useCallback(
    (rId: string, uName: string) => {
      saveRecentRoom(rId, uName);
      setShowForm(false);
    },
    [saveRecentRoom]
  );

  const {
    messages,
    users,
    typingUsers,
    replyTo,
    loginError,
    isJoining,
    isSubscribed,
    pusherClient,
    sendMessage,
    sendWhisper,
    leaveRoom: leaveChatRoom,
    handleTyping,
    setReplyTo,
    markViewOnceOpened,
    updateCallStatus,
    subscribeToSignals,
    subscribeToMemberRemoved,
    ensureCallMessage,
  } = useChat(
    session?.roomId ?? "",
    session?.username ?? "",
    session?.password ?? "",
    {
      joinAttempt: session?.attempt ?? 0,
      onJoinSuccess: handleJoinSuccess,
    }
  );

  const {
    activeCall,
    incomingCall,
    localStream,
    remotePeers,
    isMuted,
    isCameraOff,
    silentVcAllowed,
    callError,
    callDurationSeconds,
    clearCallError,
    startCall,
    answerCall,
    declineCall,
    endCall,
    toggleMute,
    toggleCamera,
    setSilentVcAllowed,
  } = useWebRTCCall({
    roomId: session?.roomId ?? "",
    password: session?.password ?? "",
    username: session?.username ?? "",
    activeUsers: users,
    subscribeToSignals,
    subscribeToMemberRemoved,
    sendCallMessage: sendMessage,
    updateCallStatus,
    ensureCallMessage,
  });

  const handleJoin = (u: string, r: string, p: string) => {
    setSession((prev) => ({
      username: u,
      roomId: r,
      password: p,
      attempt: (prev?.attempt ?? 0) + 1,
    }));
  };

  const handleSelectRecentRoom = (u: string, r: string) => {
    setModalSeed({ username: u, roomId: r });
    setShowForm(true);
  };

  const handleOpenNewRoomModal = () => {
    setModalSeed({ username: "", roomId: "" });
    setShowForm(true);
  };

  const handleLeave = () => {
    setIsCallMaximized(false);
    endCall();
    leaveChatRoom();
    setSession(null);
  };

  const handleDeleteRoom = (e: React.MouseEvent, roomToDelete: RecentRoom) => {
    deleteRecentRoom(e, roomToDelete, () => {
      setModalSeed({ username: "", roomId: "" });
      setShowForm(true);
    });
  };

  const inRoom = Boolean(
    session?.roomId && session?.username && session?.password && isSubscribed && !loginError
  );

  if (!inRoom) {
    return (
      <div className="min-h-[100dvh] w-full max-w-full overflow-x-hidden app-bg flex flex-col p-4 sm:p-6 pb-[max(1rem,calc(env(safe-area-inset-bottom)+0.75rem))] pt-[max(0.75rem,calc(env(safe-area-inset-top)+0.5rem))] font-sans relative">
        {/* Top Branding */}
        <div className="w-full max-w-6xl mx-auto flex items-center justify-between py-3 sm:py-6 mb-3 sm:mb-8">
          <div className="flex items-center gap-3">
            <Image
              src="/logo.png"
              alt="ChatU Logo"
              width={48}
              height={48}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg object-contain bg-[var(--clay-2)] border border-[var(--rim)] p-1 shrink-0"
            />
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight gradient-text">ChatU</h1>
          </div>
          <ThemePicker />
        </div>

        <div className="w-full max-w-6xl mx-auto flex-1 flex flex-col min-w-0">
          {loginError && (
            <div className="mb-4 sm:mb-6 p-3.5 sm:p-4 clay !rounded-2xl flex items-center justify-between gap-3 w-full max-w-md mx-auto">
              <div className="flex items-start gap-3 min-w-0">
                <AlertCircle className="w-5 h-5 text-[#ff6b6b] shrink-0 mt-0.5" />
                <p className="text-xs sm:text-sm font-semibold text-[#ff9db3]">{loginError}</p>
              </div>
              {recentRooms.length > 0 && session && (
                <button
                  type="button"
                  onClick={() => {
                    setModalSeed({
                      username: session.username,
                      roomId: session.roomId,
                    });
                    setShowForm(true);
                  }}
                  className="px-3 py-1.5 text-xs font-bold btn-soft shrink-0"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {recentRooms.length > 0 ? (
            <RecentRooms
              recentRooms={recentRooms}
              onJoinRoom={handleSelectRecentRoom}
              onDeleteRoom={handleDeleteRoom}
              onJoinNewRoomClick={handleOpenNewRoomModal}
            />
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center sm:mt-[-10vh] py-4">
              <div className="w-full max-w-md p-7 sm:p-9 clay pop-in">
                <h2 className="text-2xl sm:text-3xl font-bold text-center mb-1.5 gradient-text">Welcome to ChatU</h2>
                <p className="text-[var(--ink-soft)] font-medium text-center mb-6 sm:mb-8 text-sm">Enter a room code and password to start chatting</p>

                <JoinRoomForm
                  initialUsername={session?.username ?? ""}
                  initialRoomId={session?.roomId ?? ""}
                  onJoin={handleJoin}
                  isLoading={isJoining}
                />
              </div>
            </div>
          )}
        </div>

        <JoinRoomModal
          isOpen={showForm && recentRooms.length > 0}
          onClose={() => setShowForm(false)}
          onJoin={handleJoin}
          initialUsername={modalSeed.username}
          initialRoomId={modalSeed.roomId}
          errorMessage={loginError}
          isLoading={isJoining}
        />
      </div>
    );
  }

  return (
    <div className="h-[100dvh] max-h-[100dvh] w-full max-w-full app-bg flex justify-center font-sans overflow-hidden">
      <div className="w-full max-w-6xl h-full flex flex-col relative overflow-hidden min-w-0">
        <ChatHeader
          roomId={session?.roomId ?? ""}
          username={session?.username ?? ""}
          activeUsers={users}
          typingUsers={typingUsers}
          isConnected={!!pusherClient}
          isInCall={Boolean(activeCall)}
          silentVcAllowed={silentVcAllowed}
          onToggleSilentVcAllowed={() => setSilentVcAllowed(!silentVcAllowed)}
          onStartCall={(callType) => startCall(callType, "@all")}
          onLeave={handleLeave}
        />

        <CallOverlay
          username={session?.username ?? ""}
          activeCall={activeCall}
          incomingCall={incomingCall}
          localStream={localStream}
          remotePeers={remotePeers}
          isMuted={isMuted}
          isCameraOff={isCameraOff}
          callError={callError}
          callDurationSeconds={callDurationSeconds}
          onClearError={clearCallError}
          onAnswerCall={answerCall}
          onDeclineCall={declineCall}
          onEndCall={() => {
            setIsCallMaximized(false);
            endCall();
          }}
          onToggleMute={toggleMute}
          onToggleCamera={toggleCamera}
          onMaximizedChange={setIsCallMaximized}
        />

        {!(activeCall && isCallMaximized) && (
          <ChatArea
            messages={messages}
            typingUsersCount={typingUsers.size}
            currentUsername={session?.username ?? ""}
            activeCallId={activeCall?.callId ?? null}
            onReplyToMessage={setReplyTo}
            onMarkViewOnceOpened={markViewOnceOpened}
            onAnswerCall={answerCall}
            onDeclineCall={declineCall}
            onEndCall={endCall}
          />
        )}

        <ChatInput
          onSendMessage={sendMessage}
          onSendWhisper={sendWhisper}
          onTyping={handleTyping}
          onStartCall={startCall}
          onStartSilentVc={(target) => startCall("video", target, { isSilent: true })}
          onSetSilentVcAllowed={setSilentVcAllowed}
          activeUsers={users}
          currentUsername={session?.username ?? ""}
          replyTo={replyTo}
          onCancelReply={() => setReplyTo(null)}
        />
      </div>
    </div>
  );
}
