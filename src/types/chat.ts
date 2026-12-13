export type CallType = "video" | "voice";

export type CallStatus = "ringing" | "active" | "ended" | "declined";

export interface CallInfo {
  callId: string;
  callType: CallType;
  caller: string;
  targetUser?: string;
  status: CallStatus;
  participants?: string[];
}

export type WebRTCSignalType =
  | "call-invite"
  | "call-accept"
  | "call-decline"
  | "call-end"
  | "call-sync-request"
  | "silent-vc-rejected"
  | "webrtc-offer"
  | "webrtc-answer"
  | "webrtc-ice";

export interface WebRTCSignalEvent {
  type: WebRTCSignalType;
  callId: string;
  callType: CallType;
  from: string;
  to?: string;
  targetUser?: string;
  isSilent?: boolean;
  callStatus?: CallStatus;
  participants?: string[];
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

export interface Message {
  id: string;
  username: string;
  text: string;
  timestamp: number;
  isSelf: boolean;
  imageUrl?: string;
  isViewOnce?: boolean;
  isOpened?: boolean;
  mediaId?: string;
  whisperTo?: string;
  call?: CallInfo;
  replyTo?: {
    username: string;
    text: string;
  };
}

export interface RecentRoom {
  roomId: string;
  username: string;
  lastJoined: number;
}
