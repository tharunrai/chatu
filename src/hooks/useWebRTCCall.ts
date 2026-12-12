import { useState, useRef, useEffect, useCallback } from "react";
import {
  CallInfo,
  CallStatus,
  CallType,
  WebRTCSignalEvent,
} from "@/types/chat";
import { sendCallSignal } from "@/services/chatService";

export interface ActiveCallState {
  callId: string;
  callType: CallType;
  caller: string;
  targetUser?: string;
  isSilent?: boolean;
  status: "ringing" | "active";
}

export interface IncomingCallState {
  callId: string;
  callType: CallType;
  caller: string;
  targetUser?: string;
}

export interface RemotePeerStream {
  username: string;
  stream: MediaStream;
  connectionState: RTCPeerConnectionState;
}

interface PeerEntry {
  pc: RTCPeerConnection;
  makingOffer: boolean;
  ignoreOffer: boolean;
  isSettingRemoteAnswerPending: boolean;
  polite: boolean;
  pendingCandidates: RTCIceCandidateInit[];
}

interface UseWebRTCCallOptions {
  roomId: string;
  password: string;
  username: string;
  activeUsers: string[];
  subscribeToSignals: (listener: (signal: WebRTCSignalEvent) => void) => () => void;
  subscribeToMemberRemoved: (
    listener: (removedUsername: string, remainingCount: number) => void
  ) => () => void;
  sendCallMessage: (
    text: string,
    imageUrl?: string,
    isViewOnce?: boolean,
    call?: CallInfo
  ) => Promise<void>;
  updateCallStatus: (
    callId: string,
    status: CallStatus,
    opts?: { addParticipant?: string; removeParticipant?: string }
  ) => void;
  ensureCallMessage: (call: CallInfo) => void;
}

function getIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ];

  const turnUrl = process.env.NEXT_PUBLIC_TURN_URL;
  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      username: process.env.NEXT_PUBLIC_TURN_USERNAME || undefined,
      credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL || undefined,
    });
  }

  return servers;
}

function formatMediaError(err: unknown, callType: CallType): string {
  if (err instanceof DOMException) {
    if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
      return `Please allow ${callType === "video" ? "camera & microphone" : "microphone"} access in your browser.`;
    }
    if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
      return callType === "video"
        ? "No camera or microphone found on this device."
        : "No microphone found on this device.";
    }
    if (err.name === "NotReadableError") {
      return "Your camera or microphone is already in use by another app.";
    }
  }
  return `Unable to start ${callType} call. Check device permissions.`;
}

export function useWebRTCCall({
  roomId,
  password,
  username,
  activeUsers,
  subscribeToSignals,
  subscribeToMemberRemoved,
  sendCallMessage,
  updateCallStatus,
  ensureCallMessage,
}: UseWebRTCCallOptions) {
  const [activeCall, setActiveCall] = useState<ActiveCallState | null>(null);
  const [incomingCall, setIncomingCall] = useState<IncomingCallState | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remotePeers, setRemotePeers] = useState<RemotePeerStream[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [silentVcAllowed, setSilentVcAllowedState] = useState(true);
  const [callError, setCallError] = useState("");
  const [callDurationSeconds, setCallDurationSeconds] = useState(0);

  const activeCallRef = useRef<ActiveCallState | null>(null);
  const incomingCallRef = useRef<IncomingCallState | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const activeUsersCountRef = useRef<number>(activeUsers.length);
  const silentVcAllowedRef = useRef<boolean>(true);
  const peersRef = useRef<Map<string, PeerEntry>>(new Map());
  const earlyIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());

  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  useEffect(() => {
    incomingCallRef.current = incomingCall;
  }, [incomingCall]);

  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  useEffect(() => {
    activeUsersCountRef.current = activeUsers.length;
  }, [activeUsers.length]);

  useEffect(() => {
    silentVcAllowedRef.current = silentVcAllowed;
  }, [silentVcAllowed]);

  // Call duration timer while connected to at least 1 peer
  useEffect(() => {
    if (!activeCall || activeCall.status !== "active") {
      return;
    }

    const interval = setInterval(() => {
      setCallDurationSeconds((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [activeCall]);

  const removeRemotePeer = useCallback((peerUsername: string) => {
    const entry = peersRef.current.get(peerUsername);
    if (entry) {
      entry.pc.onicecandidate = null;
      entry.pc.ontrack = null;
      entry.pc.onnegotiationneeded = null;
      entry.pc.onconnectionstatechange = null;
      entry.pc.close();
      peersRef.current.delete(peerUsername);
    }
    setRemotePeers((prev) => prev.filter((p) => p.username !== peerUsername));
  }, []);

  const cleanupMediaAndPeers = useCallback(() => {
    peersRef.current.forEach((entry) => {
      entry.pc.onicecandidate = null;
      entry.pc.ontrack = null;
      entry.pc.onnegotiationneeded = null;
      entry.pc.onconnectionstatechange = null;
      entry.pc.close();
    });
    peersRef.current.clear();
    earlyIceRef.current.clear();

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
    }

    localStreamRef.current = null;
    activeCallRef.current = null;

    setLocalStream(null);
    setRemotePeers([]);
    setActiveCall(null);
    setIsMuted(false);
    setIsCameraOff(false);
    setCallDurationSeconds(0);
  }, []);

  const getOrCreatePeerEntry = useCallback(
    (peerUsername: string, callId: string, callType: CallType): PeerEntry => {
      const existing = peersRef.current.get(peerUsername);
      if (existing) {
        return existing;
      }

      const pc = new RTCPeerConnection({ iceServers: getIceServers() });
      const entry: PeerEntry = {
        pc,
        makingOffer: false,
        ignoreOffer: false,
        isSettingRemoteAnswerPending: false,
        polite: username.localeCompare(peerUsername) > 0,
        pendingCandidates: [],
      };

      // Drain any ICE candidates that arrived slightly before PeerEntry creation
      const earlyKey = `${callId}:${peerUsername}`;
      const earlyCandidates = earlyIceRef.current.get(earlyKey);
      if (earlyCandidates?.length) {
        entry.pendingCandidates.push(...earlyCandidates);
        earlyIceRef.current.delete(earlyKey);
      }

      // Attach local tracks if available, or recvonly transceivers for silent-vc viewer
      if (localStreamRef.current) {
        const stream = localStreamRef.current;
        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream);
        });
      } else if (
        activeCallRef.current?.isSilent &&
        activeCallRef.current?.caller === username
      ) {
        pc.addTransceiver("video", { direction: "recvonly" });
        pc.addTransceiver("audio", { direction: "recvonly" });
      }

      pc.onicecandidate = (event) => {
        if (event.candidate && activeCallRef.current?.callId === callId) {
          sendCallSignal({
            roomId,
            password,
            type: "webrtc-ice",
            callId,
            callType,
            from: username,
            to: peerUsername,
            candidate: event.candidate.toJSON(),
          }).catch((err) => console.error("ICE signal error:", err));
        }
      };

      pc.ontrack = (event) => {
        const incomingStream = event.streams[0] || new MediaStream([event.track]);
        setRemotePeers((prev) => {
          const exists = prev.some((p) => p.username === peerUsername);
          if (exists) {
            return prev.map((p) =>
              p.username === peerUsername
                ? { ...p, stream: incomingStream, connectionState: pc.connectionState }
                : p
            );
          }
          return [
            ...prev,
            {
              username: peerUsername,
              stream: incomingStream,
              connectionState: pc.connectionState,
            },
          ];
        });
      };

      pc.onconnectionstatechange = () => {
        setRemotePeers((prev) =>
          prev.map((p) =>
            p.username === peerUsername ? { ...p, connectionState: pc.connectionState } : p
          )
        );
        if (pc.connectionState === "failed") {
          pc.restartIce();
        }
      };

      pc.onnegotiationneeded = async () => {
        try {
          entry.makingOffer = true;
          await pc.setLocalDescription();
          if (pc.localDescription && activeCallRef.current?.callId === callId) {
            await sendCallSignal({
              roomId,
              password,
              type: "webrtc-offer",
              callId,
              callType,
              from: username,
              to: peerUsername,
              sdp: pc.localDescription.toJSON(),
            });
          }
        } catch (err) {
          console.error("Negotiation error:", err);
        } finally {
          entry.makingOffer = false;
        }
      };

      peersRef.current.set(peerUsername, entry);
      return entry;
    },
    [roomId, password, username]
  );

  const flushPendingCandidates = useCallback(async (entry: PeerEntry) => {
    while (entry.pendingCandidates.length > 0) {
      const candidate = entry.pendingCandidates.shift();
      if (candidate) {
        try {
          await entry.pc.addIceCandidate(candidate);
        } catch (err) {
          if (!entry.ignoreOffer) {
            console.error("Failed adding buffered ICE candidate:", err);
          }
        }
      }
    }
  }, []);

  // Subscribe to WebRTC signaling events on the room channel
  useEffect(() => {
    if (!roomId || !username) {
      return;
    }

    const unsubscribe = subscribeToSignals(async (signal) => {
      if (signal.from === username) return;
      if (signal.to && signal.to !== username) return;

      switch (signal.type) {
        case "call-sync-request": {
          const current = activeCallRef.current;
          // Only room-wide (@all) calls notify late joiners
          if (!current || current.targetUser) return;

          const callParticipants = [username, ...Array.from(peersRef.current.keys())];
          const responder = callParticipants.includes(current.caller)
            ? current.caller
            : [...callParticipants].sort()[0];

          if (responder === username) {
            sendCallSignal({
              roomId,
              password,
              type: "call-invite",
              callId: current.callId,
              callType: current.callType,
              from: current.caller,
              to: signal.from,
              callStatus: current.status,
              participants: callParticipants,
            }).catch((err) => console.error("Failed syncing call to new user:", err));
          }
          break;
        }

        case "call-invite": {
          if (signal.targetUser && signal.targetUser !== username) return;

          // Handle opt-in quick/silent video call
          if (signal.isSilent) {
            if (!silentVcAllowedRef.current || activeCallRef.current) {
              sendCallSignal({
                roomId,
                password,
                type: "silent-vc-rejected",
                callId: signal.callId,
                callType: signal.callType,
                from: username,
                to: signal.from,
              }).catch(() => {});
              return;
            }

            // Recipient explicitly opted in via /silent-vc-allow true -> auto-connect
            navigator.mediaDevices
              .getUserMedia({ audio: true, video: true })
              .then((stream) => {
                if (activeCallRef.current) {
                  stream.getTracks().forEach((t) => t.stop());
                  return;
                }
                const nextCall: ActiveCallState = {
                  callId: signal.callId,
                  callType: "video",
                  caller: signal.from,
                  targetUser: username,
                  isSilent: true,
                  status: "active",
                };
                localStreamRef.current = stream;
                activeCallRef.current = nextCall;
                setLocalStream(stream);
                setActiveCall(nextCall);
                setIncomingCall(null);
                setIsMuted(false);
                setIsCameraOff(false);
                setCallDurationSeconds(0);

                sendCallSignal({
                  roomId,
                  password,
                  type: "call-accept",
                  callId: signal.callId,
                  callType: "video",
                  from: username,
                }).catch(() => {});
              })
              .catch((err) => {
                setCallError(formatMediaError(err, "video"));
                sendCallSignal({
                  roomId,
                  password,
                  type: "silent-vc-rejected",
                  callId: signal.callId,
                  callType: "video",
                  from: username,
                  to: signal.from,
                }).catch(() => {});
              });
            return;
          }

          // If this invite was synced specifically to a late joiner, also show the in-chat Call card
          if (signal.to === username) {
            ensureCallMessage({
              callId: signal.callId,
              callType: signal.callType,
              caller: signal.from,
              targetUser: signal.targetUser,
              status: signal.callStatus || "ringing",
              participants: signal.participants || [signal.from],
            });
          }

          if (!activeCallRef.current) {
            setIncomingCall({
              callId: signal.callId,
              callType: signal.callType,
              caller: signal.from,
              targetUser: signal.targetUser,
            });
          }
          break;
        }

        case "silent-vc-rejected": {
          if (activeCallRef.current?.callId === signal.callId) {
            cleanupMediaAndPeers();
            setCallError(
              `${signal.from} has not enabled /silent-vc-allow true (or is busy).`
            );
          }
          break;
        }

        case "call-accept": {
          updateCallStatus(signal.callId, "active", { addParticipant: signal.from });

          if (incomingCallRef.current?.callId === signal.callId) {
            setIncomingCall(null);
          }

          if (activeCallRef.current?.callId === signal.callId) {
            setActiveCall((prev) => (prev ? { ...prev, status: "active" } : prev));
            // Creating PeerEntry attaches local tracks and triggers onnegotiationneeded -> webrtc-offer
            getOrCreatePeerEntry(signal.from, signal.callId, signal.callType);
          }
          break;
        }

        case "webrtc-offer": {
          if (activeCallRef.current?.callId !== signal.callId || !signal.sdp) return;

          const entry = getOrCreatePeerEntry(signal.from, signal.callId, signal.callType);
          const readyForOffer =
            !entry.makingOffer &&
            (entry.pc.signalingState === "stable" || entry.isSettingRemoteAnswerPending);
          const offerCollision = !readyForOffer;

          entry.ignoreOffer = !entry.polite && offerCollision;
          if (entry.ignoreOffer) return;

          try {
            await entry.pc.setRemoteDescription(signal.sdp);
            await flushPendingCandidates(entry);
            await entry.pc.setLocalDescription();
            if (entry.pc.localDescription) {
              await sendCallSignal({
                roomId,
                password,
                type: "webrtc-answer",
                callId: signal.callId,
                callType: signal.callType,
                from: username,
                to: signal.from,
                sdp: entry.pc.localDescription.toJSON(),
              });
            }
          } catch (err) {
            console.error("Failed handling WebRTC offer:", err);
          }
          break;
        }

        case "webrtc-answer": {
          if (activeCallRef.current?.callId !== signal.callId || !signal.sdp) return;
          const entry = peersRef.current.get(signal.from);
          if (!entry) return;

          try {
            entry.isSettingRemoteAnswerPending = true;
            await entry.pc.setRemoteDescription(signal.sdp);
            await flushPendingCandidates(entry);
          } catch (err) {
            console.error("Failed handling WebRTC answer:", err);
          } finally {
            entry.isSettingRemoteAnswerPending = false;
          }
          break;
        }

        case "webrtc-ice": {
          if (activeCallRef.current?.callId !== signal.callId || !signal.candidate) return;
          const entry = peersRef.current.get(signal.from);
          if (!entry) {
            const key = `${signal.callId}:${signal.from}`;
            const list = earlyIceRef.current.get(key) || [];
            list.push(signal.candidate);
            earlyIceRef.current.set(key, list);
            return;
          }

          if (!entry.pc.remoteDescription) {
            entry.pendingCandidates.push(signal.candidate);
            return;
          }

          try {
            await entry.pc.addIceCandidate(signal.candidate);
          } catch (err) {
            if (!entry.ignoreOffer) {
              console.error("Error adding ICE candidate:", err);
            }
          }
          break;
        }

        case "call-decline": {
          const current = activeCallRef.current;
          if (
            current?.callId === signal.callId &&
            peersRef.current.size === 0 &&
            (current.targetUser === signal.from || activeUsersCountRef.current <= 2)
          ) {
            updateCallStatus(signal.callId, "declined");
            cleanupMediaAndPeers();
            setCallError(`${signal.from} declined the call.`);
          }
          break;
        }

        case "call-end": {
          updateCallStatus(signal.callId, signal.callStatus === "ended" ? "ended" : "active", {
            removeParticipant: signal.from,
          });

          if (
            incomingCallRef.current?.callId === signal.callId &&
            (incomingCallRef.current.caller === signal.from || signal.callStatus === "ended")
          ) {
            setIncomingCall(null);
            updateCallStatus(signal.callId, "ended");
          }

          if (activeCallRef.current?.callId === signal.callId) {
            removeRemotePeer(signal.from);
            if (peersRef.current.size === 0 || signal.callStatus === "ended") {
              updateCallStatus(signal.callId, "ended");
              cleanupMediaAndPeers();
              if (signal.callStatus !== "ended") {
                sendCallSignal({
                  roomId,
                  password,
                  type: "call-end",
                  callId: signal.callId,
                  callType: signal.callType,
                  from: username,
                  callStatus: "ended",
                }).catch(() => {});
              }
            }
          }
          break;
        }
      }
    });

    return () => {
      unsubscribe();
      peersRef.current.forEach((entry) => {
        entry.pc.onicecandidate = null;
        entry.pc.ontrack = null;
        entry.pc.onnegotiationneeded = null;
        entry.pc.onconnectionstatechange = null;
        entry.pc.close();
      });
      peersRef.current.clear();
      earlyIceRef.current.clear();
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;
      }
      activeCallRef.current = null;
      incomingCallRef.current = null;
    };
  }, [
    roomId,
    password,
    username,
    subscribeToSignals,
    getOrCreatePeerEntry,
    flushPendingCandidates,
    updateCallStatus,
    ensureCallMessage,
    removeRemotePeer,
    cleanupMediaAndPeers,
  ]);

  // Clean up and end call if peers or all other members leave the Pusher room abruptly
  useEffect(() => {
    if (!roomId || !username) return;

    return subscribeToMemberRemoved((removedUsername, remainingCount) => {
      if (incomingCallRef.current?.caller === removedUsername) {
        updateCallStatus(incomingCallRef.current.callId, "ended");
        setIncomingCall(null);
      }

      const current = activeCallRef.current;
      if (!current) return;

      const wasConnectedPeer = peersRef.current.has(removedUsername);
      if (wasConnectedPeer) {
        removeRemotePeer(removedUsername);
        updateCallStatus(current.callId, "active", { removeParticipant: removedUsername });
      }

      const noPeersLeftAfterDisconnect = wasConnectedPeer && peersRef.current.size === 0;
      const roomNowEmpty = remainingCount <= 1;

      if (noPeersLeftAfterDisconnect || roomNowEmpty) {
        updateCallStatus(current.callId, "ended", { removeParticipant: username });
        cleanupMediaAndPeers();
        sendCallSignal({
          roomId,
          password,
          type: "call-end",
          callId: current.callId,
          callType: current.callType,
          from: username,
          callStatus: "ended",
        }).catch(() => {});
      }
    });
  }, [
    roomId,
    password,
    username,
    subscribeToMemberRemoved,
    removeRemotePeer,
    updateCallStatus,
    cleanupMediaAndPeers,
  ]);

  // Notify peers if user closes or refreshes the tab mid-call
  useEffect(() => {
    const handleBeforeUnload = () => {
      const current = activeCallRef.current;
      if (!current || !roomId || !username) return;
      sendCallSignal({
        roomId,
        password,
        type: "call-end",
        callId: current.callId,
        callType: current.callType,
        from: username,
      }).catch(() => {});
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [roomId, password, username]);

  const startCall = useCallback(
    async (
      callType: CallType,
      rawTargetUser?: string,
      options?: { isSilent?: boolean }
    ) => {
      if (!roomId || !username) return;
      setCallError("");

      const isSilent = Boolean(options?.isSilent);

      if (activeCallRef.current) {
        setCallError("Finish your current call before starting a new one.");
        return;
      }

      let resolvedTarget: string | undefined;
      if (rawTargetUser) {
        const cleaned = rawTargetUser.replace(/^@/, "").trim();
        if (cleaned && cleaned.toLowerCase() !== "all") {
          const matchedUser = activeUsers.find(
            (u) => u.toLowerCase() === cleaned.toLowerCase()
          );
          if (!matchedUser) {
            setCallError(`User "@${cleaned}" is not currently in this room.`);
            return;
          }
          if (matchedUser === username) {
            setCallError("You cannot send a direct call request to yourself.");
            return;
          }
          resolvedTarget = matchedUser;
        }
      }

      if (isSilent && !resolvedTarget) {
        setCallError("Usage: /silent-vc @username (must target a specific user).");
        return;
      }

      let stream: MediaStream | null = null;
      if (!isSilent) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: callType === "video",
          });
        } catch (err) {
          setCallError(formatMediaError(err, callType));
          return;
        }
      }

      const callId = crypto.randomUUID();
      const nextCall: ActiveCallState = {
        callId,
        callType,
        caller: username,
        targetUser: resolvedTarget,
        isSilent,
        status: "ringing",
      };

      localStreamRef.current = stream;
      activeCallRef.current = nextCall;
      setLocalStream(stream);
      setActiveCall(nextCall);
      setIncomingCall(null);
      setIsMuted(false);
      setIsCameraOff(callType === "voice" || isSilent);
      setCallDurationSeconds(0);

      const callInfo: CallInfo = {
        callId,
        callType,
        caller: username,
        targetUser: resolvedTarget,
        status: "ringing",
        participants: [username],
      };

      const messageText = resolvedTarget
        ? `Direct ${callType === "video" ? "Video" : "Voice"} Call request for @${resolvedTarget}`
        : `Started an @all ${callType === "video" ? "Video" : "Voice"} Call`;

      try {
        if (!isSilent) {
          await sendCallMessage(messageText, undefined, false, callInfo);
        }
        await sendCallSignal({
          roomId,
          password,
          type: "call-invite",
          callId,
          callType,
          from: username,
          targetUser: resolvedTarget,
          isSilent,
        });
      } catch (err) {
        console.error("Failed to dispatch call invite:", err);
        setCallError("Failed to send call request.");
        cleanupMediaAndPeers();
      }
    },
    [roomId, password, username, activeUsers, sendCallMessage, cleanupMediaAndPeers]
  );

  const answerCall = useCallback(
    async (call: { callId: string; callType: CallType; caller: string; targetUser?: string }) => {
      if (!roomId || !username) return;
      setCallError("");

      if (call.targetUser && call.targetUser !== username) {
        setCallError(`This direct call request is for @${call.targetUser}.`);
        return;
      }

      if (activeCallRef.current?.callId === call.callId) return;
      if (activeCallRef.current) {
        setCallError("Please end your current call before answering another.");
        return;
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: call.callType === "video",
        });
      } catch (err) {
        setCallError(formatMediaError(err, call.callType));
        return;
      }

      const nextCall: ActiveCallState = {
        callId: call.callId,
        callType: call.callType,
        caller: call.caller,
        targetUser: call.targetUser,
        status: "active",
      };

      localStreamRef.current = stream;
      activeCallRef.current = nextCall;
      setLocalStream(stream);
      setActiveCall(nextCall);
      setIncomingCall(null);
      setIsMuted(false);
      setIsCameraOff(call.callType === "voice");
      setCallDurationSeconds(0);

      updateCallStatus(call.callId, "active", { addParticipant: username });

      try {
        await sendCallSignal({
          roomId,
          password,
          type: "call-accept",
          callId: call.callId,
          callType: call.callType,
          from: username,
        });
      } catch (err) {
        console.error("Failed to send call-accept signal:", err);
        setCallError("Failed to answer call.");
        cleanupMediaAndPeers();
      }
    },
    [roomId, password, username, updateCallStatus, cleanupMediaAndPeers]
  );

  const declineCall = useCallback(
    async (call: { callId: string; callType: CallType; caller: string; targetUser?: string }) => {
      if (!roomId || !username) return;

      if (incomingCallRef.current?.callId === call.callId) {
        setIncomingCall(null);
      }

      if (call.targetUser === username || activeUsers.length <= 2) {
        updateCallStatus(call.callId, "declined");
      }

      try {
        await sendCallSignal({
          roomId,
          password,
          type: "call-decline",
          callId: call.callId,
          callType: call.callType,
          from: username,
          to: call.caller,
        });
      } catch (err) {
        console.error("Failed to send call-decline signal:", err);
      }
    },
    [roomId, password, username, activeUsers.length, updateCallStatus]
  );

  const endCall = useCallback(async () => {
    const current = activeCallRef.current;
    const hadNoOtherPeers = peersRef.current.size === 0;
    cleanupMediaAndPeers();

    if (!current || !roomId || !username) return;

    updateCallStatus(current.callId, "ended", { removeParticipant: username });

    try {
      await sendCallSignal({
        roomId,
        password,
        type: "call-end",
        callId: current.callId,
        callType: current.callType,
        from: username,
        callStatus: hadNoOtherPeers ? "ended" : undefined,
      });
    } catch (err) {
      console.error("Failed to send call-end signal:", err);
    }
  }, [roomId, password, username, cleanupMediaAndPeers, updateCallStatus]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    setIsMuted((prev) => {
      const next = !prev;
      stream.getAudioTracks().forEach((track) => {
        track.enabled = !next;
      });
      return next;
    });
  }, []);

  const toggleCamera = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    setIsCameraOff((prev) => {
      const next = !prev;
      stream.getVideoTracks().forEach((track) => {
        track.enabled = !next;
      });
      return next;
    });
  }, []);

  const setSilentVcAllowed = useCallback((allowed: boolean) => {
    silentVcAllowedRef.current = allowed;
    setSilentVcAllowedState(allowed);
  }, []);

  return {
    activeCall,
    incomingCall,
    localStream,
    remotePeers,
    isMuted,
    isCameraOff,
    silentVcAllowed,
    callError,
    callDurationSeconds,
    clearCallError: () => setCallError(""),
    startCall,
    answerCall,
    declineCall,
    endCall,
    toggleMute,
    toggleCamera,
    setSilentVcAllowed,
  };
}
