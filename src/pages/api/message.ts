import { NextApiRequest, NextApiResponse } from 'next';
import { pusherServer as pusher } from '@/services/pusherServer';
import { verifyActiveRoomPassword } from '@/services/roomSecurity';
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  const {
    roomId,
    password,
    username,
    text,
    timestamp,
    replyTo,
    imageUrl,
    isViewOnce,
    mediaId,
    chunkIndex,
    totalChunks,
    chunkData,
    whisperTo,
    call,
  } = req.body;

  const access = verifyActiveRoomPassword(String(roomId || ''), typeof password === 'string' ? password : undefined);
  if (!access.ok) {
    return res.status(access.status || 401).json({ success: false, message: access.error });
  }

  try {
    // Trigger 'new-message' event on the presence channel
    await pusher.trigger(`presence-room-${roomId}`, 'new-message', {
      username,
      text,
      timestamp,
      replyTo,
      imageUrl,
      isViewOnce,
      mediaId,
      chunkIndex,
      totalChunks,
      chunkData,
      whisperTo,
      call,
    });

    res.status(200).json({ success: true });
  } catch (error) {
    console.error('Pusher error:', error);
    res.status(500).json({ success: false, error: 'Failed to trigger event' });
  }
}
