import { NextApiRequest, NextApiResponse } from "next";
import { pusherServer as pusher } from "@/services/pusherServer";
import { verifyActiveRoomPassword } from "@/services/roomSecurity";

const VALID_SIGNAL_TYPES = new Set([
  "call-invite",
  "call-accept",
  "call-decline",
  "call-end",
  "call-sync-request",
  "silent-vc-rejected",
  "webrtc-offer",
  "webrtc-answer",
  "webrtc-ice",
]);

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ message: "Method Not Allowed" });
  }

  const {
    roomId,
    password,
    type,
    callId,
    callType,
    from,
    to,
    targetUser,
    isSilent,
    callStatus,
    participants,
    sdp,
    candidate,
  } = req.body || {};

  if (!roomId || !type || !callId || !from || !VALID_SIGNAL_TYPES.has(type)) {
    return res.status(400).json({ success: false, message: "Invalid signaling payload" });
  }

  const access = verifyActiveRoomPassword(
    String(roomId),
    typeof password === "string" ? password : undefined
  );
  if (!access.ok) {
    return res.status(access.status || 401).json({ success: false, message: access.error });
  }

  try {
    await pusher.trigger(`presence-room-${roomId}`, "webrtc-signal", {
      type,
      callId,
      callType: callType === "voice" ? "voice" : "video",
      from,
      to,
      targetUser,
      isSilent: Boolean(isSilent),
      callStatus,
      participants,
      sdp,
      candidate,
    });

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("WebRTC signal error:", error);
    return res.status(500).json({ success: false, error: "Failed to dispatch signal" });
  }
}
