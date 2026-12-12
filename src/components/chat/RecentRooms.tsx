import React from "react";
import Image from "next/image";
import { MessageSquare, Trash2, Plus } from "lucide-react";
import { RecentRoom } from "@/types/chat";

interface RecentRoomsProps {
  recentRooms: RecentRoom[];
  onJoinRoom: (username: string, roomId: string) => void;
  onDeleteRoom: (e: React.MouseEvent, room: RecentRoom) => void;
  onJoinNewRoomClick: () => void;
}

export default function RecentRooms({
  recentRooms,
  onJoinRoom,
  onDeleteRoom,
  onJoinNewRoomClick,
}: RecentRoomsProps) {
  return (
    <div className="w-full min-w-0">
      <div className="mb-7 inline-flex items-center gap-2.5 pill px-4 py-2 text-[var(--ink-soft)]">
        <MessageSquare className="w-4 h-4 text-[var(--purple)]" />
        <h2 className="text-sm font-bold tracking-wide">Recent rooms</h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 w-full min-w-0 pb-4">
        {recentRooms.map((room, idx) => (
          <div
            key={`${room.roomId}-${room.username}-${idx}`}
            onClick={() => onJoinRoom(room.username, room.roomId)}
            className="room-card relative p-6 cursor-pointer group flex flex-col items-start gap-4 touch-manipulation min-w-0 max-w-full"
          >
            <button
              type="button"
              onClick={(e) => onDeleteRoom(e, room)}
              title="Remove room"
              className="absolute top-3.5 right-3.5 p-2 btn-soft hover:!text-rose-500 z-10 touch-manipulation"
            >
              <Trash2 className="w-4 h-4" />
            </button>

            <div className="w-12 h-12 rounded-lg overflow-hidden bg-[var(--clay-2)] shrink-0 group-hover:scale-105 transition-transform shadow-[0_2px_0_var(--ledge),0_0_0_2px_var(--rim)]">
              <Image
                src={`https://api.dicebear.com/10.x/shape-grid/svg?seed=${encodeURIComponent(room.roomId)}`}
                alt={room.roomId}
                width={56}
                height={56}
                unoptimized
                className="w-full h-full object-cover"
              />
            </div>
            <div className="w-full min-w-0">
              <h3 className="text-xl font-bold text-[var(--ink)] mb-1.5 truncate max-w-full">{room.roomId}</h3>
              <div className="inline-flex items-center gap-1.5 pill pl-1 pr-3 py-1 text-xs text-[var(--ink-soft)] min-w-0 max-w-full">
                <div className="w-5 h-5 avatar overflow-hidden shrink-0">
                  <Image
                    src={`https://api.dicebear.com/10.x/notionists/svg?seed=${encodeURIComponent(room.username)}`}
                    alt={room.username}
                    width={20}
                    height={20}
                    unoptimized
                    className="w-full h-full object-cover"
                  />
                </div>
                <span className="font-semibold truncate max-w-[120px]">{room.username}</span>
              </div>
            </div>
          </div>
        ))}

        <div
          onClick={onJoinNewRoomClick}
          className="room-card p-6 cursor-pointer flex flex-col items-center justify-center gap-3 text-[var(--purple)] min-h-[170px] touch-manipulation group"
        >
          <div className="w-14 h-14 rounded-full btn-clay flex items-center justify-center group-hover:rotate-90 transition-transform">
            <Plus className="w-7 h-7" strokeWidth={3} />
          </div>
          <span className="font-bold">New Room</span>
        </div>
      </div>
    </div>
  );
}
