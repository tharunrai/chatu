import React from "react";
import { X } from "lucide-react";
import JoinRoomForm from "./JoinRoomForm";

interface JoinRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  onJoin: (username: string, roomId: string) => void;
  initialUsername?: string;
  initialRoomId?: string;
}

export default function JoinRoomModal({
  isOpen,
  onClose,
  onJoin,
  initialUsername = "",
  initialRoomId = "",
}: JoinRoomModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-md p-5 sm:p-6 bg-gray-900 border border-gray-800 rounded-2xl sm:rounded-3xl shadow-2xl relative animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 p-2.5 text-gray-400 hover:text-white hover:bg-gray-800 active:scale-95 rounded-xl transition-all touch-manipulation"
          title="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        <h2 className="text-xl font-bold text-gray-100 mb-1">Add New Room</h2>
        <p className="text-sm text-gray-400 mb-6">Enter a room name and your username to join.</p>

        <JoinRoomForm
          initialUsername={initialUsername}
          initialRoomId={initialRoomId}
          onJoin={onJoin}
        />
      </div>
    </div>
  );
}
