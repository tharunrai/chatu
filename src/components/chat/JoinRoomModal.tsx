import React from "react";
import { X } from "lucide-react";
import JoinRoomForm from "./JoinRoomForm";

interface JoinRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  onJoin: (username: string, roomId: string, password: string) => void;
  initialUsername?: string;
  initialRoomId?: string;
  errorMessage?: string;
  isLoading?: boolean;
}

export default function JoinRoomModal({
  isOpen,
  onClose,
  onJoin,
  initialUsername = "",
  initialRoomId = "",
  errorMessage = "",
  isLoading = false,
}: JoinRoomModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-md p-6 sm:p-8 clay relative pop-in max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2.5 btn-soft touch-manipulation"
          title="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        <h2 className="text-2xl font-bold gradient-text mb-1">
          {initialRoomId ? "Unlock Room" : "New Room"}
        </h2>
        <p className="text-sm text-[var(--ink-soft)] mb-6 font-medium">
          Enter your unique name, room code, and room password.
        </p>

        {errorMessage && (
          <div className="mb-4 p-3 rounded-xl bg-[#4a2132] border border-[#ff6b6b]/40 text-xs font-semibold text-[#ff9db3]">
            {errorMessage}
          </div>
        )}

        <JoinRoomForm
          key={`${initialRoomId}-${initialUsername}`}
          initialUsername={initialUsername}
          initialRoomId={initialRoomId}
          onJoin={onJoin}
          isLoading={isLoading}
        />
      </div>
    </div>
  );
}
