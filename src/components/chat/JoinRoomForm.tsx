import React, { useState } from "react";
import { LogIn, Lock, Eye, EyeOff, Loader2 } from "lucide-react";

interface JoinRoomFormProps {
  initialUsername?: string;
  initialRoomId?: string;
  onJoin: (username: string, roomId: string, password: string) => void;
  buttonText?: string;
  isLoading?: boolean;
}

export default function JoinRoomForm({
  initialUsername = "",
  initialRoomId = "",
  onJoin,
  buttonText = "Join Room",
  isLoading = false,
}: JoinRoomFormProps) {
  const [username, setUsername] = useState(initialUsername);
  const [roomId, setRoomId] = useState(initialRoomId);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (username.trim() && roomId.trim() && password) {
      onJoin(username.trim(), roomId.trim(), password);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label className="block text-sm font-semibold text-[var(--ink-soft)] mb-2 ml-1">Username</label>
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Enter your unique username"
          className="w-full px-5 py-3.5 field rounded-lg text-[16px] sm:text-sm"
          required
        />
      </div>
      <div>
        <label className="block text-sm font-semibold text-[var(--ink-soft)] mb-2 ml-1">Room code</label>
        <input
          type="text"
          value={roomId}
          onChange={(e) => setRoomId(e.target.value)}
          placeholder="e.g. general, tech, engineering"
          className="w-full px-5 py-3.5 field rounded-lg text-[16px] sm:text-sm"
          required
        />
      </div>
      <div>
        <label className="block text-sm font-semibold text-[var(--ink-soft)] mb-2 ml-1 flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-[var(--purple)]" />
          <span>Room password</span>
        </label>
        <div className="relative">
          <input
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter room password"
            className="w-full pl-5 pr-12 py-3.5 field rounded-lg text-[16px] sm:text-sm"
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-[var(--muted)] hover:text-[var(--ink)] touch-manipulation"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        <p className="text-[11px] text-[var(--muted)] mt-1.5 ml-1">
          First person in an empty room sets the password; others must match both room code and password.
        </p>
      </div>
      <button
        type="submit"
        disabled={isLoading}
        className="w-full flex items-center justify-center gap-2 py-3.5 px-4 btn-clay btn-pink text-base mt-7 touch-manipulation disabled:opacity-70"
      >
        {isLoading ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Verifying & Joining...</span>
          </>
        ) : (
          <>
            <LogIn className="w-5 h-5" />
            <span>{buttonText}</span>
          </>
        )}
      </button>
    </form>
  );
}
