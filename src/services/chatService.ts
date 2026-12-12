import { CallInfo, WebRTCSignalEvent } from "@/types/chat";

export interface SendChatMessageParams {
  roomId: string;
  password?: string;
  username: string;
  text: string;
  msgId: string;
  msgTimestamp: number;
  imageUrl?: string;
  isViewOnce?: boolean;
  whisperTo?: string;
  call?: CallInfo;
  replyTo?: {
    username: string;
    text: string;
  };
}

/**
 * Handles sending a chat message to the server via API.
 * Automatically chunks large images to bypass Pusher payload limits.
 */
export async function sendChatMessage(params: SendChatMessageParams): Promise<void> {
  const {
    roomId,
    password,
    username,
    text,
    msgId,
    msgTimestamp,
    imageUrl,
    isViewOnce,
    whisperTo,
    call,
    replyTo,
  } = params;

  if (imageUrl) {
    // Chunk base64 string into 6000 character segments (~6KB per event)
    const CHUNK_SIZE = 6000;
    const totalChunks = Math.ceil(imageUrl.length / CHUNK_SIZE);

    for (let i = 0; i < totalChunks; i++) {
      const chunkData = imageUrl.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
      await fetch("/api/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId,
          password,
          username,
          text: i === 0 ? text : "",
          timestamp: msgTimestamp,
          mediaId: msgId,
          chunkIndex: i,
          totalChunks,
          chunkData,
          isViewOnce,
          replyTo: i === 0 ? replyTo : undefined,
        }),
      });
    }
  } else {
    // Standard text or call-request message
    await fetch("/api/message", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roomId,
        password,
        username,
        text,
        timestamp: msgTimestamp,
        whisperTo,
        call,
        replyTo,
      }),
    });
  }
}

export interface SendCallSignalParams extends WebRTCSignalEvent {
  roomId: string;
  password?: string;
}

/**
 * Dispatches a WebRTC signaling payload (call invite/accept/decline/end, SDP, ICE)
 * through the Next.js signaling endpoint onto the room's Pusher presence channel.
 */
export async function sendCallSignal(params: SendCallSignalParams): Promise<void> {
  const res = await fetch("/api/signal", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
    keepalive: true,
  });

  if (!res.ok) {
    throw new Error(`Signaling failed with status ${res.status}`);
  }
}
