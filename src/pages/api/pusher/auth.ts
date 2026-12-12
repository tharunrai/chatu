import { NextApiRequest, NextApiResponse } from 'next';
import { pusherServer as pusher } from '@/services/pusherServer';
import {
  extractRoomIdFromChannel,
  isValidUsername,
  verifyOrClaimRoomPassword,
} from '@/services/roomSecurity';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  const { socket_id, channel_name, username, password } = req.body;
  const cleanUsername = typeof username === 'string' ? username.trim() : '';
  const cleanPassword = typeof password === 'string' ? password : '';

  if (!socket_id || !channel_name || !cleanUsername || !cleanPassword) {
    return res.status(400).json({ message: 'Room code, username, and password are required.' });
  }

  const usernameCheck = isValidUsername(cleanUsername);
  if (!usernameCheck.ok) {
    return res.status(400).json({ message: usernameCheck.error });
  }

  const roomId = extractRoomIdFromChannel(String(channel_name));

  try {
    // 1. Fetch current users in the presence channel
    const response = await pusher.get({
      path: `/channels/${channel_name}/users`,
    });

    let users: Array<{ id: string }> = [];
    if (response.status === 200) {
      const result = await response.json();
      users = result.users || [];
    }

    // 2. Verify (or set if room is empty) the room password
    const passwordCheck = verifyOrClaimRoomPassword(roomId, cleanPassword, users.length);
    if (!passwordCheck.ok) {
      return res.status(passwordCheck.status || 401).json({ message: passwordCheck.error });
    }

    // 3. Enforce case-insensitive unique username inside the room
    const normalizedTarget = cleanUsername.toLowerCase();
    const isUsernameTaken = users.some(
      (user) => user.id.trim().toLowerCase() === normalizedTarget
    );

    if (isUsernameTaken) {
      return res.status(409).json({ message: 'Username is already taken in this room.' });
    }

    // 4. If valid and unique, authorize the connection
    const presenceData = {
      user_id: cleanUsername,
      user_info: {
        username: cleanUsername,
      },
    };

    const authResponse = pusher.authorizeChannel(socket_id, channel_name, presenceData);
    res.status(200).send(authResponse);
  } catch (error) {
    console.error('Pusher auth error:', error);
    res.status(500).json({ message: 'Failed to authorize' });
  }
}
