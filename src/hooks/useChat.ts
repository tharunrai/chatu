import { useReducer, useEffect, useRef, useCallback } from "react";
import Pusher, { Channel } from "pusher-js";
import { CallInfo, CallStatus, Message, WebRTCSignalEvent } from "@/types/chat";
import { sendCallSignal, sendChatMessage } from "@/services/chatService";

export interface PusherMember {
  id: string;
  info: {
    username: string;
  };
}

export interface PusherMembers {
  each: (callback: (member: PusherMember) => void) => void;
}

export interface ChatMessageEvent {
  username: string;
  text: string;
  timestamp: number;
  imageUrl?: string;
  isViewOnce?: boolean;
  mediaId?: string;
  chunkIndex?: number;
  totalChunks?: number;
  chunkData?: string;
  whisperTo?: string;
  call?: CallInfo;
  replyTo?: {
    username: string;
    text: string;
  };
}

export interface TypingEvent {
  username: string;
  isTyping: boolean;
}

export interface ChatState {
  messages: Message[];
  users: string[];
  typingUsers: Set<string>;
  replyTo: Message | null;
  loginError: string;
  isJoining: boolean;
  isSubscribed: boolean;
  pusherClient: Pusher | null;
}

type ChatAction =
  | { type: "SET_PUSHER_CLIENT"; client: Pusher | null }
  | { type: "SUBSCRIBING" }
  | { type: "SUBSCRIPTION_SUCCEEDED"; users: string[]; systemMessage: Message }
  | { type: "SUBSCRIPTION_ERROR"; error: string }
  | { type: "MEMBER_ADDED"; username: string; systemMessage: Message }
  | { type: "MEMBER_REMOVED"; username: string; systemMessage: Message }
  | { type: "MESSAGE_RECEIVED"; message: Message; senderUsername: string }
  | { type: "MESSAGE_SENT"; message: Message }
  | { type: "TYPING_CHANGED"; username: string; isTyping: boolean }
  | { type: "SET_REPLY_TO"; message: Message | null }
  | { type: "MARK_VIEW_ONCE_OPENED"; messageId: string }
  | {
      type: "UPDATE_CALL_STATUS";
      callId: string;
      status: CallStatus;
      addParticipant?: string;
      removeParticipant?: string;
    }
  | { type: "ENSURE_CALL_MESSAGE"; message: Message }
  | { type: "LEAVE_ROOM" };

const initialState: ChatState = {
  messages: [],
  users: [],
  typingUsers: new Set(),
  replyTo: null,
  loginError: "",
  isJoining: false,
  isSubscribed: false,
  pusherClient: null,
};

function createSystemMessage(text: string): Message {
  return {
    id: crypto.randomUUID(),
    username: "System",
    text,
    timestamp: Date.now(),
    isSelf: false,
  };
}

export function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case "SET_PUSHER_CLIENT":
      return { ...state, pusherClient: action.client };

    case "SUBSCRIBING":
      return {
        ...state,
        isJoining: true,
        isSubscribed: false,
        loginError: "",
      };

    case "SUBSCRIPTION_SUCCEEDED":
      return {
        ...state,
        isJoining: false,
        isSubscribed: true,
        loginError: "",
        users: action.users,
        messages: [...state.messages, action.systemMessage],
      };

    case "SUBSCRIPTION_ERROR":
      return {
        ...state,
        isJoining: false,
        isSubscribed: false,
        loginError: action.error,
        pusherClient: null,
      };

    case "MEMBER_ADDED":
      return {
        ...state,
        users: [...state.users, action.username],
        messages: [...state.messages, action.systemMessage],
      };

    case "MEMBER_REMOVED": {
      const nextTyping = new Set(state.typingUsers);
      nextTyping.delete(action.username);
      return {
        ...state,
        users: state.users.filter((u) => u !== action.username),
        typingUsers: nextTyping,
        messages: [...state.messages, action.systemMessage],
      };
    }

    case "MESSAGE_RECEIVED": {
      const exists = state.messages.some(
        (m) =>
          m.id === action.message.id ||
          (m.timestamp === action.message.timestamp && m.username === action.message.username && m.text === action.message.text)
      );
      const nextTyping = new Set(state.typingUsers);
      nextTyping.delete(action.senderUsername);

      if (exists) {
        return { ...state, typingUsers: nextTyping };
      }

      return {
        ...state,
        messages: [...state.messages, action.message],
        typingUsers: nextTyping,
      };
    }

    case "MESSAGE_SENT":
      return {
        ...state,
        messages: [...state.messages, action.message],
        replyTo: null,
      };

    case "MARK_VIEW_ONCE_OPENED":
      return {
        ...state,
        messages: state.messages.map((m) =>
          m.id === action.messageId
            ? { ...m, isOpened: true, imageUrl: undefined }
            : m
        ),
      };

    case "UPDATE_CALL_STATUS":
      return {
        ...state,
        messages: state.messages.map((m) => {
          if (m.call?.callId !== action.callId) return m;
          const currentParticipants = m.call.participants ?? [];
          let nextParticipants = currentParticipants;
          if (action.addParticipant && !nextParticipants.includes(action.addParticipant)) {
            nextParticipants = [...nextParticipants, action.addParticipant];
          }
          if (action.removeParticipant) {
            nextParticipants = nextParticipants.filter((p) => p !== action.removeParticipant);
          }
          const nextStatus =
            action.removeParticipant && nextParticipants.length === 0
              ? "ended"
              : action.status;
          return {
            ...m,
            call: {
              ...m.call,
              status: nextStatus,
              participants: nextParticipants,
            },
          };
        }),
      };

    case "ENSURE_CALL_MESSAGE": {
      const callId = action.message.call?.callId;
      if (callId && state.messages.some((m) => m.call?.callId === callId)) {
        return state;
      }
      return {
        ...state,
        messages: [...state.messages, action.message],
      };
    }

    case "TYPING_CHANGED": {
      const nextTyping = new Set(state.typingUsers);
      if (action.isTyping) {
        nextTyping.add(action.username);
      } else {
        nextTyping.delete(action.username);
      }
      return { ...state, typingUsers: nextTyping };
    }

    case "SET_REPLY_TO":
      return { ...state, replyTo: action.message };

    case "LEAVE_ROOM":
      return {
        ...initialState,
      };

    default:
      return state;
  }
}

interface UseChatOptions {
  joinAttempt?: number;
  onJoinSuccess?: (roomId: string, username: string) => void;
}

export function useChat(
  roomId: string,
  username: string,
  password: string,
  options?: UseChatOptions
) {
  const { joinAttempt = 0, onJoinSuccess } = options || {};
  const [state, dispatch] = useReducer(chatReducer, initialState);
  const channelRef = useRef<Channel | null>(null);
  const signalListenersRef = useRef<Set<(signal: WebRTCSignalEvent) => void>>(new Set());
  const memberRemovedListenersRef = useRef<
    Set<(removedUsername: string, remainingCount: number) => void>
  >(new Set());
  const activeUsersRef = useRef<string[]>([]);

  // In-memory chunks store for streaming reassembly
  const mediaStoreRef = useRef<
    Map<
      string,
      {
        chunks: string[];
        receivedCount: number;
        totalChunks: number;
        username: string;
        text: string;
        timestamp: number;
        isViewOnce?: boolean;
        replyTo?: {
          username: string;
          text: string;
        };
      }
    >
  >(new Map());

  useEffect(() => {
    if (!roomId || !username || !password) {
      dispatch({ type: "LEAVE_ROOM" });
      return;
    }

    const pusherKey = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const pusherCluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;

    if (!pusherKey || !pusherCluster) {
      console.error("Missing Pusher environment variables.");
      dispatch({ type: "SUBSCRIPTION_ERROR", error: "Missing Pusher configuration." });
      return;
    }

    dispatch({ type: "SUBSCRIBING" });

    const pusher = new Pusher(pusherKey, {
      cluster: pusherCluster,
      channelAuthorization: {
        endpoint: "/api/pusher/auth",
        transport: "ajax",
        params: { username, password },
      },
    });

    dispatch({ type: "SET_PUSHER_CLIENT", client: pusher });

    const channelName = `presence-room-${roomId}`;
    const channel = pusher.subscribe(channelName);
    channelRef.current = channel;

    channel.bind("pusher:subscription_succeeded", (members: PusherMembers) => {
      const userList: string[] = [];
      members.each((member: PusherMember) => userList.push(member.info.username));
      activeUsersRef.current = userList;

      if (onJoinSuccess) {
        onJoinSuccess(roomId, username);
      }

      dispatch({
        type: "SUBSCRIPTION_SUCCEEDED",
        users: userList,
        systemMessage: createSystemMessage(`You joined room: ${roomId}`),
      });

      // Ask any ongoing @all calls in the room to notify this newly joined user
      if (userList.length > 1) {
        sendCallSignal({
          roomId,
          password,
          type: "call-sync-request",
          callId: "sync",
          callType: "video",
          from: username,
        }).catch(() => {});
      }
    });

    channel.bind(
      "pusher:subscription_error",
      (err: number | { status?: number; message?: string }) => {
        const statusCode = typeof err === "number" ? err : err?.status;
        let errorMsg = "Failed to join the room. Please try again.";

        if (statusCode === 409) {
          errorMsg = "Username is already taken in this room.";
        } else if (statusCode === 401) {
          errorMsg = "Incorrect password for this room.";
        } else if (statusCode === 400) {
          errorMsg = "Please enter a valid username, room code, and password.";
        }

        dispatch({ type: "SUBSCRIPTION_ERROR", error: errorMsg });
        pusher.unsubscribe(channelName);
        pusher.disconnect();
      }
    );

    channel.bind("pusher:member_added", (member: PusherMember) => {
      if (!activeUsersRef.current.includes(member.info.username)) {
        activeUsersRef.current = [...activeUsersRef.current, member.info.username];
      }
      dispatch({
        type: "MEMBER_ADDED",
        username: member.info.username,
        systemMessage: createSystemMessage(`${member.info.username} joined the room.`),
      });
    });

    channel.bind("pusher:member_removed", (member: PusherMember) => {
      activeUsersRef.current = activeUsersRef.current.filter(
        (u) => u !== member.info.username
      );
      const remainingCount = activeUsersRef.current.length;

      dispatch({
        type: "MEMBER_REMOVED",
        username: member.info.username,
        systemMessage: createSystemMessage(`${member.info.username} left the room.`),
      });

      memberRemovedListenersRef.current.forEach((listener) =>
        listener(member.info.username, remainingCount)
      );
    });

    channel.bind("new-message", (data: ChatMessageEvent) => {
      // Ignore self-echo messages if needed
      if (data.username === username) {
        return;
      }

      // Drop whispers intended for another user silently
      if (data.whisperTo && data.whisperTo !== username) {
        return;
      }

      // Handle chunked media streaming
      if (data.mediaId && data.totalChunks && data.chunkIndex !== undefined && data.chunkData) {
        let entry = mediaStoreRef.current.get(data.mediaId);
        if (!entry) {
          entry = {
            chunks: new Array(data.totalChunks),
            receivedCount: 0,
            totalChunks: data.totalChunks,
            username: data.username,
            text: data.text,
            timestamp: data.timestamp,
            isViewOnce: data.isViewOnce,
            replyTo: data.replyTo,
          };
          mediaStoreRef.current.set(data.mediaId, entry);
        }

        if (!entry.chunks[data.chunkIndex]) {
          entry.chunks[data.chunkIndex] = data.chunkData;
          entry.receivedCount++;
        }

        // Keep text/reply context from chunk 0 if present
        if (data.chunkIndex === 0 && data.text) {
          entry.text = data.text;
        }

        // When all chunks arrive, reassemble in memory
        if (entry.receivedCount === entry.totalChunks) {
          const assembledImageUrl = entry.chunks.join("");
          const incomingMessage: Message = {
            id: data.mediaId,
            username: entry.username,
            text: entry.text,
            timestamp: entry.timestamp,
            isSelf: false,
            imageUrl: assembledImageUrl,
            isViewOnce: entry.isViewOnce,
            replyTo: entry.replyTo,
          };

          mediaStoreRef.current.delete(data.mediaId);

          dispatch({
            type: "MESSAGE_RECEIVED",
            message: incomingMessage,
            senderUsername: data.username,
          });
        }
        return;
      }

      // Direct message (non-chunked text / image / whisper / call request)
      const incomingMessage: Message = {
        id: crypto.randomUUID(),
        username: data.username,
        text: data.text,
        timestamp: data.timestamp,
        isSelf: false,
        imageUrl: data.imageUrl,
        isViewOnce: data.isViewOnce,
        whisperTo: data.whisperTo,
        call: data.call,
        replyTo: data.replyTo,
      };

      dispatch({
        type: "MESSAGE_RECEIVED",
        message: incomingMessage,
        senderUsername: data.username,
      });
    });

    channel.bind("webrtc-signal", (signal: WebRTCSignalEvent) => {
      signalListenersRef.current.forEach((listener) => listener(signal));
    });

    channel.bind("client-typing", (data: TypingEvent) => {
      dispatch({
        type: "TYPING_CHANGED",
        username: data.username,
        isTyping: data.isTyping,
      });
    });

    return () => {
      pusher.unsubscribe(channelName);
      pusher.disconnect();
      channelRef.current = null;
    };
  }, [roomId, username, password, joinAttempt, onJoinSuccess]);

  const leaveRoom = useCallback(() => {
    if (channelRef.current?.subscribed) {
      channelRef.current.trigger("client-typing", { username, isTyping: false });
    }
    dispatch({ type: "LEAVE_ROOM" });
  }, [username]);

  const handleTyping = useCallback(
    (isTyping: boolean) => {
      if (channelRef.current?.subscribed) {
        channelRef.current.trigger("client-typing", { username, isTyping });
      }
    },
    [username]
  );

  const sendMessage = useCallback(
    async (
      text: string,
      imageUrl?: string,
      isViewOnce?: boolean,
      call?: CallInfo,
      whisperTo?: string
    ) => {
      if (!roomId || !username) return;

      const msgTimestamp = Date.now();
      const replyData =
        !whisperTo && state.replyTo
          ? { username: state.replyTo.username, text: state.replyTo.text }
          : undefined;

      const msgId = crypto.randomUUID();

      const selfMessage: Message = {
        id: msgId,
        username,
        text,
        timestamp: msgTimestamp,
        isSelf: true,
        imageUrl,
        isViewOnce,
        whisperTo,
        call,
        replyTo: replyData,
      };

      dispatch({ type: "MESSAGE_SENT", message: selfMessage });

      try {
        await sendChatMessage({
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
          replyTo: replyData,
        });
      } catch (error) {
        console.error("Failed to send message", error);
      }
    },
    [roomId, password, username, state.replyTo]
  );

  const sendWhisper = useCallback(
    async (targetUser: string, text: string) => {
      await sendMessage(text, undefined, false, undefined, targetUser);
    },
    [sendMessage]
  );

  const setReplyTo = useCallback((message: Message | null) => {
    dispatch({ type: "SET_REPLY_TO", message });
  }, []);

  const markViewOnceOpened = useCallback((messageId: string) => {
    dispatch({ type: "MARK_VIEW_ONCE_OPENED", messageId });
  }, []);

  const updateCallStatus = useCallback(
    (
      callId: string,
      status: CallStatus,
      opts?: { addParticipant?: string; removeParticipant?: string }
    ) => {
      dispatch({
        type: "UPDATE_CALL_STATUS",
        callId,
        status,
        addParticipant: opts?.addParticipant,
        removeParticipant: opts?.removeParticipant,
      });
    },
    []
  );

  const subscribeToSignals = useCallback((listener: (signal: WebRTCSignalEvent) => void) => {
    signalListenersRef.current.add(listener);
    return () => {
      signalListenersRef.current.delete(listener);
    };
  }, []);

  const subscribeToMemberRemoved = useCallback(
    (listener: (removedUsername: string, remainingCount: number) => void) => {
      memberRemovedListenersRef.current.add(listener);
      return () => {
        memberRemovedListenersRef.current.delete(listener);
      };
    },
    []
  );

  const ensureCallMessage = useCallback((call: CallInfo) => {
    const label = call.callType === "video" ? "Video" : "Voice";
    const syncMessage: Message = {
      id: `call-${call.callId}`,
      username: call.caller,
      text: `Ongoing @all ${label} Call`,
      timestamp: Date.now(),
      isSelf: false,
      call,
    };
    dispatch({ type: "ENSURE_CALL_MESSAGE", message: syncMessage });
  }, []);

  return {
    messages: state.messages,
    users: state.users,
    typingUsers: state.typingUsers,
    replyTo: state.replyTo,
    loginError: state.loginError,
    isJoining: state.isJoining,
    isSubscribed: state.isSubscribed,
    pusherClient: state.pusherClient,
    sendMessage,
    sendWhisper,
    leaveRoom,
    handleTyping,
    setReplyTo,
    markViewOnceOpened,
    updateCallStatus,
    subscribeToSignals,
    subscribeToMemberRemoved,
    ensureCallMessage,
  };
}
