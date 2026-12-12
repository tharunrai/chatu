import crypto from "crypto";

declare global {
  var __chatuRoomLocks: Map<string, string> | undefined;
}

const roomLocks: Map<string, string> =
  globalThis.__chatuRoomLocks ?? new Map<string, string>();

if (!globalThis.__chatuRoomLocks) {
  globalThis.__chatuRoomLocks = roomLocks;
}

const RESERVED_USERNAMES = new Set(["system", "all"]);

function getServerSecret(): string {
  return process.env.PUSHER_SECRET || "chatu-dev-room-secret";
}

export function hashRoomPassword(roomId: string, password: string): string {
  return crypto
    .createHmac("sha256", getServerSecret())
    .update(`${roomId.trim()}::${password}`)
    .digest("hex");
}

function timingSafeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function extractRoomIdFromChannel(channelName: string): string {
  return channelName.replace(/^presence-room-/, "").trim();
}

export function isValidUsername(username: string): { ok: boolean; error?: string } {
  const trimmed = username.trim();
  if (!trimmed) {
    return { ok: false, error: "Username cannot be empty." };
  }
  if (trimmed.length > 64) {
    return { ok: false, error: "Username must be 64 characters or less." };
  }
  if (RESERVED_USERNAMES.has(trimmed.toLowerCase())) {
    return { ok: false, error: `Username "${trimmed}" is reserved.` };
  }
  return { ok: true };
}

export function verifyOrClaimRoomPassword(
  roomId: string,
  password: string,
  activeUserCount: number
): { ok: boolean; status?: number; error?: string } {
  const normalizedRoom = roomId.trim();
  if (!normalizedRoom || !password) {
    return {
      ok: false,
      status: 400,
      error: "Room code and password are required.",
    };
  }

  const candidateHash = hashRoomPassword(normalizedRoom, password);

  // If the room currently has 0 connected users, allow claiming/setting the room password
  if (activeUserCount === 0) {
    roomLocks.set(normalizedRoom, candidateHash);
    return { ok: true };
  }

  const existingHash = roomLocks.get(normalizedRoom);
  if (!existingHash) {
    // Fallback if server memory was cleared while users remained connected
    roomLocks.set(normalizedRoom, candidateHash);
    return { ok: true };
  }

  if (!timingSafeEqualHex(existingHash, candidateHash)) {
    return {
      ok: false,
      status: 401,
      error: "Incorrect password for this room.",
    };
  }

  return { ok: true };
}

export function verifyActiveRoomPassword(
  roomId: string,
  password?: string
): { ok: boolean; status?: number; error?: string } {
  const normalizedRoom = roomId.trim();
  const existingHash = roomLocks.get(normalizedRoom);
  if (!existingHash) {
    return { ok: true };
  }

  if (!password) {
    return {
      ok: false,
      status: 401,
      error: "Room password is required.",
    };
  }

  const candidateHash = hashRoomPassword(normalizedRoom, password);
  if (!timingSafeEqualHex(existingHash, candidateHash)) {
    return {
      ok: false,
      status: 401,
      error: "Incorrect password for this room.",
    };
  }

  return { ok: true };
}
