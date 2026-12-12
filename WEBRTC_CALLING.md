# Native WebRTC Voice & Video Calling in ChatU

ChatU implements **peer-to-peer (P2P) voice and video calling** using **Native WebRTC (`RTCPeerConnection`)** for media streaming and your existing **Pusher presence channel (`presence-room-{roomId}`)** for signaling—keeping the entire application **100% pure Next.js** (serverless-compatible with zero Socket.IO or custom Node servers).

---

## 1. Architecture Overview

| Layer | Responsibility | Transport |
| :--- | :--- | :--- |
| **Chat & Presence** | Room membership, text messages, images, typing indicators, and in-chat Call Request cards | Pusher Channels (`new-message`, `presence-room-*`) |
| **Call Signaling** | Introducing peers (`call-invite`, `call-accept`, `call-decline`, `call-end`, `call-sync-request`, `webrtc-offer`, `webrtc-answer`, `webrtc-ice`) | `POST /api/signal` → Pusher `webrtc-signal` event |
| **Voice & Video Media** | Live encrypted audio & video streams (`SRTP`) | Direct browser-to-browser **WebRTC (`RTCPeerConnection`)** |

> **Why this hybrid works well:** Pusher never touches audio or video bytes (avoiding Pusher's 10 KB payload limit and 200k/day quota burn), while Pusher reliably delivers the small JSON handshake packets required to connect peers.

---

## 2. Call Lifecycle & Sequence

```mermaid
sequenceDiagram
    participant Caller as Caller (Browser A)
    participant API as Next.js /api/message & /api/signal
    participant Pusher as Pusher Presence Channel
    participant Callee as Callee (Browser B)

    Caller->>Caller: getUserMedia (mic / cam)
    Caller->>API: POST /api/message (Call Request card)
    API->>Pusher: trigger "new-message" (call status: ringing)
    Caller->>API: POST /api/signal (type: "call-invite")
    API->>Pusher: trigger "webrtc-signal"
    Pusher-->>Callee: Call Request card + Incoming Call banner

    Callee->>Callee: Clicks Answer -> getUserMedia
    Callee->>API: POST /api/signal (type: "call-accept")
    API->>Pusher: trigger "webrtc-signal"
    Pusher-->>Caller: Receives "call-accept"

    Caller->>Caller: Create RTCPeerConnection + SDP Offer
    Caller->>API: POST /api/signal (type: "webrtc-offer")
    Pusher-->>Callee: Receives "webrtc-offer"
    Callee->>Callee: setRemoteDescription + Create SDP Answer
    Callee->>API: POST /api/signal (type: "webrtc-answer")
    Pusher-->>Caller: Receives "webrtc-answer"

    Caller<<-->>Pusher: Exchange "webrtc-ice" candidates
    Pusher<<-->>Callee: Exchange "webrtc-ice" candidates

    Caller<<==>>Callee: Direct P2P Audio / Video Stream (WebRTC)
```

---

## 3. CLI Chat Commands & UI Triggers

Users can start calls in **three ways**:

1. **CLI Commands in Chat Input (`src/components/chat/ChatInput.tsx`)**
   * `/video-call` or `/video-call @all` — Sends a room-wide (`@all`) **Video Call Request** card and also notifies any new users who join the room while the call is active.
   * `/voice-call` or `/voice-call @all` — Sends a room-wide (`@all`) **Voice Call Request** card and also notifies any new users who join the room while the call is active.
   * `/video-call @username` or `/video-call username` — Sends a **direct Video Call Request** targeted only at that specific member (does not notify future joiners).
   * `/voice-call @username` or `/voice-call username` — Sends a **direct Voice Call Request** targeted only at that specific member (does not notify future joiners).
   * `/whisper @username <message>` — Silently sends a private text message visible only to `@username` (does not trigger typing indicators for other room members).
   * Typing `/` opens a live **CLI command palette** above the input bar with `ArrowUp` / `ArrowDown` / `Tab` / `Enter` autocomplete, listing `@all` (for calls) and online peers.

2. **Header Quick Buttons (`src/components/chat/ChatHeader.tsx`)**
   * Phone icon (`Voice Call`) and Video icon (`Video Call`) in the top header bar—both act as **`@all`** calls by default.

3. **Late-Joiner Sync for `@all` Calls**
   * When a new user subscribes to a room with existing members, `useChat` automatically dispatches a `call-sync-request` signal.
   * If an `@all` (non-username-specific) call is currently ringing or active, a single designated call participant responds with a targeted `call-invite` containing the current call status and participants, displaying both the **Incoming Call Banner** and the **In-Chat Call Request Card** for the newly joined user.

3. **In-Chat Call Request Cards (`src/components/chat/ChatArea.tsx`)**
   * Every call request appears inside the chat timeline as an interactive card showing:
     * Call type (`Video Call Request` or `Voice Call Request`)
     * Target (`Room call` or `Direct to @username`)
     * Live status (`Ringing...`, `In call (N)`, `Declined`, or `Ended`)
     * **Answer / Join** and **Decline** buttons for recipients, or **End Call** when connected.

---

## 4. Files Added & Modified

* **`src/types/chat.ts`**
  * Added `CallType`, `CallStatus`, `CallInfo`, `WebRTCSignalType`, `WebRTCSignalEvent`, and optional `Message.call`.
* **`src/pages/api/signal.ts`** *(New)*
  * Serverless Next.js API endpoint validating signaling payloads and triggering `webrtc-signal` on `presence-room-${roomId}`.
* **`src/pages/api/message.ts` & `src/services/chatService.ts`**
  * Extended `sendChatMessage` and `/api/message` to carry `call` metadata on chat messages, and added `sendCallSignal()` for `/api/signal`.
* **`src/hooks/useChat.ts`**
  * Binds `"webrtc-signal"` on the existing Pusher channel and exposes `subscribeToSignals()` so `useWebRTCCall` shares the single Pusher connection.
  * Added `UPDATE_CALL_STATUS` reducer action to keep in-chat Call Request cards synchronized in real time.
* **`src/hooks/useWebRTCCall.ts`** *(New)*
  * Manages `RTCPeerConnection` instances per peer (1-on-1 or small group mesh), `getUserMedia`, mute/camera toggles, call duration timer, and cleanup when leaving a room or when a peer disconnects.
  * Implements **Perfect Negotiation** (`polite = username.localeCompare(peer) > 0`) to prevent offer collisions ("glare") if two users connect simultaneously.
  * Implements **ICE candidate buffering** (`pendingCandidates` and `earlyIceRef`) so ICE candidates arriving before `setRemoteDescription` are queued and applied cleanly.
* **`src/components/chat/CallOverlay.tsx`** *(New)*
  * Renders the incoming call notification toast, error banners (e.g., mic/camera permissions), active video grid (mirrored local preview + remote peer tiles), voice call avatar stage, and collapsible call controls.
* **`src/components/chat/ChatArea.tsx`, `src/components/chat/ChatInput.tsx`, `src/components/chat/ChatHeader.tsx`, `src/app/page.tsx`**
  * Wired call request cards, CLI slash command parser/autocomplete, header triggers, and call overlay into the main `ChatApp` layout.

---

## 5. STUN & Optional TURN Configuration

By default, `useWebRTCCall` uses Google's free public STUN servers:
* `stun:stun.l.google.com:19302`
* `stun:stun1.l.google.com:19302`

For users behind strict corporate firewalls or symmetric mobile NATs (~10–20% of connections), direct P2P can fail without a **TURN** relay server. You can configure any TURN provider (such as **Metered** or **Cloudflare TURN**) via environment variables in `.env.local`:

```env
NEXT_PUBLIC_TURN_URL="turn:global.relay.metered.ca:80"
NEXT_PUBLIC_TURN_USERNAME="your_turn_username"
NEXT_PUBLIC_TURN_CREDENTIAL="your_turn_credential"
```

---

## 6. Operational Notes & Best Practices
* **HTTPS Required in Production:** Browsers block `navigator.mediaDevices.getUserMedia` on insecure `http://` origins (except `http://localhost`). Always deploy with HTTPS (e.g., Vercel).
* **Mesh Room Size:** Peer-to-peer WebRTC works best for **2–4 participants** in a call. For larger group video calls (5+ active cameras), consider migrating the media transport to an SFU like LiveKit or Daily while keeping the same chat UI.
