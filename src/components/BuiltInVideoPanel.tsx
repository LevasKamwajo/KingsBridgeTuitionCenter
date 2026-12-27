import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  RefreshCw,
  SwitchCamera,
  Users,
  Video,
  VideoOff,
} from 'lucide-react';
import {buildWhatsAppUrl} from '../lib/catalog';
import {
  ICE_SERVERS,
  deleteWebRtcSignal,
  removeVideoPeer,
  sendWebRtcSignal,
  subscribeToIncomingSignals,
  subscribeToVideoPeers,
  upsertVideoPeer,
  waitForIceGathering,
  type VideoPeerPresence,
  type WebRtcSignalDoc,
} from '../lib/webrtcService';

interface BuiltInVideoPanelProps {
  roomId: string;
  subject: string;
  courseTitle: string;
  userId: string;
  userName: string;
  userRole: string;
  isAuthenticated: boolean;
  onSwitchToJitsi: () => void;
}

interface RemoteTile {
  uid: string;
  name: string;
  role: string;
  stream: MediaStream | null;
  micMuted: boolean;
  camOff: boolean;
  audioOnly: boolean;
  connState: string;
}

function RemoteVideoTile({tile}: {tile: RemoteTile}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const hasVideo = Boolean(tile.stream && tile.stream.getVideoTracks().length > 0 && !tile.camOff && !tile.audioOnly);
    if (videoRef.current && tile.stream && hasVideo) {
      videoRef.current.srcObject = tile.stream;
    }
    if (audioRef.current && tile.stream) {
      audioRef.current.srcObject = tile.stream;
    }
  }, [tile.stream, tile.camOff, tile.audioOnly]);

  const showVideo = Boolean(tile.stream && tile.stream.getVideoTracks().length > 0 && !tile.camOff && !tile.audioOnly);

  return (
    <div className="relative bg-[#0D1713] border border-white/10 rounded-lg overflow-hidden aspect-video flex items-center justify-center">
      {showVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="flex flex-col items-center gap-2 text-white/80 p-4 text-center">
          <div className="w-14 h-14 rounded-full bg-[#0F4C3A] border border-white/20 flex items-center justify-center font-serif text-xl font-semibold text-white">
            {tile.name.trim().slice(0, 1).toUpperCase() || 'K'}
          </div>
          <p className="text-xs font-medium text-white/90">{tile.name}</p>
          <p className="text-[11px] text-white/60">
            {tile.connState === 'connected'
              ? tile.audioOnly
                ? 'Voice only'
                : 'Camera off'
              : tile.connState === 'failed'
                ? 'Network blocked — try Switch to Jitsi'
                : 'Connecting audio/video...'}
          </p>
        </div>
      )}
      <audio ref={audioRef} autoPlay playsInline className="hidden" />
      <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2">
        <span className="px-2 py-0.5 text-[11px] font-medium bg-black/60 text-white rounded truncate">
          {tile.name} · {tile.role}
        </span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/60 text-white/90">
          {tile.micMuted ? <MicOff className="w-3 h-3 text-[#FDA29B]" /> : <Mic className="w-3 h-3 text-[#6CE9A6]" />}
        </span>
      </div>
    </div>
  );
}

export function BuiltInVideoPanel({
  roomId,
  subject,
  courseTitle,
  userId,
  userName,
  userRole,
  isAuthenticated,
  onSwitchToJitsi,
}: BuiltInVideoPanelProps) {
  const [inCall, setInCall] = useState(false);
  const [joining, setJoining] = useState(false);
  const [audioOnly, setAudioOnly] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [sharingScreen, setSharingScreen] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const [waitingPeers, setWaitingPeers] = useState<VideoPeerPresence[]>([]);
  const [remoteTiles, setRemoteTiles] = useState<RemoteTile[]>([]);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteStreamsRef = useRef<Map<string, MediaStream>>(new Map());
  const peerStatesRef = useRef<Map<string, string>>(new Map());
  const peerMetaRef = useRef<Map<string, VideoPeerPresence>>(new Map());
  const offeredToRef = useRef<Set<string>>(new Set());
  const inCallRef = useRef(false);

  const syncTiles = useCallback(() => {
    const tiles: RemoteTile[] = [];
    peerMetaRef.current.forEach((meta, uid) => {
      if (uid === userId) return;
      tiles.push({
        uid,
        name: meta.name,
        role: meta.role,
        stream: remoteStreamsRef.current.get(uid) || null,
        micMuted: meta.micMuted,
        camOff: meta.camOff,
        audioOnly: meta.audioOnly,
        connState: peerStatesRef.current.get(uid) || 'connecting',
      });
    });
    setRemoteTiles(tiles);
  }, [userId]);

  const closePeer = useCallback(
    (peerUid: string) => {
      const pc = peersRef.current.get(peerUid);
      if (pc) {
        pc.close();
        peersRef.current.delete(peerUid);
      }
      remoteStreamsRef.current.delete(peerUid);
      peerStatesRef.current.delete(peerUid);
      offeredToRef.current.delete(peerUid);
      syncTiles();
    },
    [syncTiles],
  );

  const attachLocalTracks = useCallback((pc: RTCPeerConnection) => {
    const localStream = localStreamRef.current;
    if (!localStream) return;
    const activeScreenTrack = screenStreamRef.current?.getVideoTracks()[0];
    localStream.getTracks().forEach((track) => {
      if (track.kind === 'video' && activeScreenTrack) {
        pc.addTrack(activeScreenTrack, screenStreamRef.current || localStream);
      } else {
        pc.addTrack(track, localStream);
      }
    });
  }, []);

  const createPeerConnection = useCallback(
    (peerUid: string): RTCPeerConnection => {
      const existing = peersRef.current.get(peerUid);
      if (existing) {
        existing.close();
      }
      const pc = new RTCPeerConnection(ICE_SERVERS);
      attachLocalTracks(pc);

      const remoteStream = new MediaStream();
      remoteStreamsRef.current.set(peerUid, remoteStream);

      pc.ontrack = (event) => {
        if (event.streams && event.streams[0]) {
          remoteStreamsRef.current.set(peerUid, event.streams[0]);
        } else {
          remoteStream.addTrack(event.track);
          remoteStreamsRef.current.set(peerUid, remoteStream);
        }
        syncTiles();
      };

      pc.onconnectionstatechange = () => {
        peerStatesRef.current.set(peerUid, pc.connectionState);
        syncTiles();
      };

      peersRef.current.set(peerUid, pc);
      return pc;
    },
    [attachLocalTracks, syncTiles],
  );

  const sendOfferTo = useCallback(
    async (peer: VideoPeerPresence) => {
      if (!inCallRef.current || offeredToRef.current.has(peer.uid)) return;
      offeredToRef.current.add(peer.uid);
      try {
        const pc = createPeerConnection(peer.uid);
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });
        await pc.setLocalDescription(offer);
        await waitForIceGathering(pc, 2500);
        const finalSdp = pc.localDescription?.sdp || offer.sdp || '';
        await sendWebRtcSignal(roomId, {
          fromUid: userId,
          toUid: peer.uid,
          fromName: userName,
          fromRole: userRole,
          type: 'offer',
          sdp: finalSdp,
        });
      } catch (err) {
        console.error('Could not send offer:', err);
        offeredToRef.current.delete(peer.uid);
      }
    },
    [createPeerConnection, roomId, userId, userName, userRole],
  );

  const handleIncomingSignal = useCallback(
    async (sig: WebRtcSignalDoc) => {
      // Ignore stale signals older than 2 minutes
      if (Date.now() - sig.createdAt > 120000) {
        void deleteWebRtcSignal(roomId, sig.id);
        return;
      }
      if (!inCallRef.current || sig.fromUid === userId) {
        void deleteWebRtcSignal(roomId, sig.id);
        return;
      }

      try {
        if (sig.type === 'hangup') {
          closePeer(sig.fromUid);
        } else if (sig.type === 'offer' && sig.sdp) {
          const pc = createPeerConnection(sig.fromUid);
          await pc.setRemoteDescription({type: 'offer', sdp: sig.sdp});
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await waitForIceGathering(pc, 2500);
          const finalSdp = pc.localDescription?.sdp || answer.sdp || '';
          await sendWebRtcSignal(roomId, {
            fromUid: userId,
            toUid: sig.fromUid,
            fromName: userName,
            fromRole: userRole,
            type: 'answer',
            sdp: finalSdp,
          });
        } else if (sig.type === 'answer' && sig.sdp) {
          const pc = peersRef.current.get(sig.fromUid);
          if (pc && pc.signalingState === 'have-local-offer') {
            await pc.setRemoteDescription({type: 'answer', sdp: sig.sdp});
          }
        }
      } catch (err) {
        console.error('Error handling signal:', err);
      } finally {
        void deleteWebRtcSignal(roomId, sig.id);
      }
    },
    [closePeer, createPeerConnection, roomId, userId, userName, userRole],
  );

  // Always show who is currently in the video call even before joining
  useEffect(() => {
    if (!isAuthenticated) return;
    const unsub = subscribeToVideoPeers(
      roomId,
      (peers) => {
        setWaitingPeers(peers.filter((p) => p.uid !== userId));
        const activeIds = new Set(peers.map((p) => p.uid));
        peerMetaRef.current = new Map(peers.map((p) => [p.uid, p]));

        // Close connections for peers who left
        Array.from(peersRef.current.keys()).forEach((existingUid) => {
          if (!activeIds.has(existingUid)) {
            closePeer(existingUid);
          }
        });

        // Deterministic offerer to avoid glare: higher UID sends the offer
        if (inCallRef.current) {
          peers.forEach((peer) => {
            if (peer.uid === userId) return;
            if (userId > peer.uid && !peersRef.current.has(peer.uid)) {
              void sendOfferTo(peer);
            }
          });
        }
        syncTiles();
      },
      (msg) => setErrorMsg(msg),
    );
    return unsub;
  }, [closePeer, isAuthenticated, roomId, sendOfferTo, syncTiles, userId]);

  // Listen for incoming WebRTC signals only while inside the call
  useEffect(() => {
    if (!isAuthenticated || !inCall) return;
    const unsub = subscribeToIncomingSignals(
      roomId,
      userId,
      (sig) => {
        void handleIncomingSignal(sig);
      },
      (msg) => setErrorMsg(msg),
    );
    return unsub;
  }, [handleIncomingSignal, inCall, isAuthenticated, roomId, userId]);

  // Keep local <video> preview attached
  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = screenStreamRef.current || localStreamRef.current;
    }
  }, [inCall, sharingScreen, camOff, audioOnly]);

  const stopAllMediaAndPeers = useCallback(
    async (notifyLeave: boolean) => {
      inCallRef.current = false;
      setInCall(false);
      setSharingScreen(false);

      if (notifyLeave && isAuthenticated) {
        const peerIds = Array.from(peersRef.current.keys());
        await Promise.all(
          peerIds.map((toUid) =>
            sendWebRtcSignal(roomId, {
              fromUid: userId,
              toUid,
              fromName: userName,
              fromRole: userRole,
              type: 'hangup',
              sdp: '',
            }).catch(() => {}),
          ),
        );
        await removeVideoPeer(roomId, userId);
      }

      peersRef.current.forEach((pc) => pc.close());
      peersRef.current.clear();
      remoteStreamsRef.current.clear();
      peerStatesRef.current.clear();
      offeredToRef.current.clear();

      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      setRemoteTiles([]);
    },
    [isAuthenticated, roomId, userId, userName, userRole],
  );

  // Clean up on unmount
  useEffect(() => {
    return () => {
      void stopAllMediaAndPeers(true);
    };
  }, [stopAllMediaAndPeers]);

  const handleJoinCall = async (voiceOnly: boolean) => {
    setErrorMsg('');
    if (!isAuthenticated) {
      setErrorMsg('Please sign in through the KingsBridge Portal to start or join live video.');
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg('Your browser does not support camera/mic here. Open in Chrome or Safari, or tap Jitsi Backup.');
      return;
    }

    setJoining(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {echoCancellation: true, noiseSuppression: true},
        video: voiceOnly
          ? false
          : {
              facingMode,
              width: {ideal: 640},
              height: {ideal: 480},
            },
      });
      localStreamRef.current = stream;
      setAudioOnly(voiceOnly);
      setCamOff(voiceOnly);
      setMicMuted(false);
      inCallRef.current = true;
      setInCall(true);

      await upsertVideoPeer(roomId, {
        uid: userId,
        name: userName,
        role: userRole,
        audioOnly: voiceOnly,
        micMuted: false,
        camOff: voiceOnly,
      });

      // Immediately initiate offers to existing peers where userId > peer.uid
      peerMetaRef.current.forEach((peer) => {
        if (peer.uid !== userId && userId > peer.uid) {
          void sendOfferTo(peer);
        }
      });
    } catch (err) {
      const name = (err as {name?: string})?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorMsg(
          'Camera/microphone permission was blocked. Allow Camera & Mic in your browser address bar, or tap Join Voice Only.',
        );
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setErrorMsg('No camera found on this device. Tap Join Voice Only to teach or listen with audio.');
      } else {
        setErrorMsg('Could not access camera/microphone. Try Join Voice Only or open in Chrome/Safari.');
      }
      await stopAllMediaAndPeers(false);
    } finally {
      setJoining(false);
    }
  };

  const handleToggleMic = async () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextMuted = !micMuted;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setMicMuted(nextMuted);
    await upsertVideoPeer(roomId, {uid: userId, name: userName, role: userRole, audioOnly, micMuted: nextMuted, camOff}).catch(() => {});
  };

  const handleToggleCam = async () => {
    const stream = localStreamRef.current;
    if (!stream || audioOnly) return;
    const nextOff = !camOff;
    stream.getVideoTracks().forEach((t) => {
      t.enabled = !nextOff;
    });
    setCamOff(nextOff);
    await upsertVideoPeer(roomId, {uid: userId, name: userName, role: userRole, audioOnly, micMuted, camOff: nextOff}).catch(() => {});
  };

  const handleFlipCamera = async () => {
    if (audioOnly || !localStreamRef.current || sharingScreen) return;
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    try {
      const newCamStream = await navigator.mediaDevices.getUserMedia({
        video: {facingMode: nextFacing, width: {ideal: 640}, height: {ideal: 480}},
      });
      const newTrack = newCamStream.getVideoTracks()[0];
      if (!newTrack) return;

      const oldTrack = localStreamRef.current.getVideoTracks()[0];
      if (oldTrack) {
        localStreamRef.current.removeTrack(oldTrack);
        oldTrack.stop();
      }
      localStreamRef.current.addTrack(newTrack);

      peersRef.current.forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) void sender.replaceTrack(newTrack);
      });

      setFacingMode(nextFacing);
      if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
    } catch {
      setErrorMsg('Could not switch camera on this device.');
    }
  };

  const handleToggleScreenShare = async () => {
    if (sharingScreen) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
      peersRef.current.forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender && camTrack) void sender.replaceTrack(camTrack);
      });
      setSharingScreen(false);
      if (localVideoRef.current && localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      return;
    }

    if (!navigator.mediaDevices || !('getDisplayMedia' in navigator.mediaDevices)) {
      setErrorMsg('Screen sharing is supported on desktop browsers (Chrome/Edge/Safari). On phone, use the shared Whiteboard.');
      return;
    }
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({video: true});
      const screenTrack = screenStream.getVideoTracks()[0];
      if (!screenTrack) return;
      screenStreamRef.current = screenStream;
      peersRef.current.forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) void sender.replaceTrack(screenTrack);
        else if (localStreamRef.current) pc.addTrack(screenTrack, screenStream);
      });
      screenTrack.onended = () => {
        void handleToggleScreenShare();
      };
      setSharingScreen(true);
      if (localVideoRef.current) localVideoRef.current.srcObject = screenStream;
    } catch {
      // User canceled screen share picker
    }
  };

  const handleReconnect = () => {
    offeredToRef.current.clear();
    peerMetaRef.current.forEach((peer) => {
      if (peer.uid !== userId && userId > peer.uid) {
        closePeer(peer.uid);
        void sendOfferTo(peer);
      }
    });
  };

  const portalLink = `${window.location.origin}${window.location.pathname}`;
  const whatsappInviteUrl = buildWhatsAppUrl(
    `Join our live KingsBridge ${subject} class (${courseTitle}):\nOpen ${portalLink}, sign in, and enter Live Classroom → room "${roomId}".`,
  );

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(
        `KingsBridge Live ${subject} Class (${courseTitle})\nLink: ${portalLink}\nRoom: ${roomId}`,
      );
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2400);
    } catch {
      setErrorMsg('Could not copy automatically. Use the WhatsApp button to share.');
    }
  };

  return (
    <div className="flex-1 bg-[#13201B] flex flex-col">
      {/* Top Bar */}
      <div className="px-3 sm:px-4 py-2.5 bg-[#0D1713] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-white/85">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="font-semibold text-white whitespace-nowrap">{subject}</span>
          <span className="px-2 py-0.5 text-[10px] font-semibold bg-[#0F4C3A] text-white rounded whitespace-nowrap">
            Built-In Video · No Login
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] text-white/70 whitespace-nowrap">
            <Users className="w-3 h-3" />
            {inCall ? `${remoteTiles.length + 1} live` : `${waitingPeers.length} waiting`}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyInvite}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-white/90 bg-white/10 hover:bg-white/20 rounded cursor-pointer whitespace-nowrap"
          >
            {copiedLink ? <Check className="w-3 h-3 text-[#6CE9A6]" /> : <Copy className="w-3 h-3" />}
            {copiedLink ? 'Copied!' : 'Copy Invite'}
          </button>
          <a
            href={whatsappInviteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-white bg-[#0F4C3A] hover:bg-[#14634C] rounded whitespace-nowrap"
          >
            WhatsApp
          </a>
          <button
            type="button"
            onClick={onSwitchToJitsi}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-white/75 border border-white/20 hover:text-white hover:border-white/40 rounded cursor-pointer whitespace-nowrap"
          >
            Jitsi Backup
            <ExternalLink className="w-3 h-3" />
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="px-4 py-2.5 bg-[#FEF3F2] border-b border-[#B42318]/30 text-xs font-medium text-[#B42318]">
          {errorMsg}
        </div>
      )}

      {!inCall ? (
        <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
          <div className="max-w-md w-full bg-white rounded-xl p-6 sm:p-8 text-center space-y-5 shadow-lg">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#E8F0ED] text-[#0F4C3A] flex items-center justify-center">
              <Video className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-serif text-2xl font-semibold text-[#13201B]">{subject} Live Class</h2>
              <p className="text-sm text-[#52605A]">
                One tap to start — <strong className="text-[#13201B]">no Jitsi login, no extra app, no waiting.</strong>
              </p>
              {waitingPeers.length > 0 && (
                <p className="text-xs font-semibold text-[#0F4C3A] pt-1">
                  {waitingPeers.length} {waitingPeers.length === 1 ? 'person is' : 'people are'} already live in this room!
                </p>
              )}
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={joining}
                onClick={() => void handleJoinCall(false)}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold bg-[#0F4C3A] text-white rounded-lg hover:bg-[#0B3A2C] disabled:opacity-60 cursor-pointer"
              >
                <Video className="w-4 h-4" />
                {joining ? 'Starting Camera & Mic...' : 'Start Video & Audio'}
              </button>
              <button
                type="button"
                disabled={joining}
                onClick={() => void handleJoinCall(true)}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold border border-[#0F4C3A]/30 text-[#0F4C3A] bg-[#F9F9F7] rounded-lg hover:bg-[#E8F0ED] disabled:opacity-60 cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                Join Voice Only (Saves Data)
              </button>
            </div>

            <p className="text-[11px] text-[#52605A] leading-relaxed">
              Best for small groups (up to ~6 live cameras) on Chrome or Safari. For very large classes, you can switch to{' '}
              <button type="button" onClick={onSwitchToJitsi} className="underline text-[#0F4C3A] font-medium cursor-pointer">
                Jitsi Backup
              </button>{' '}
              or paste a Google Meet / Zoom link.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-between p-3 sm:p-4 gap-3">
          {/* Video Grid */}
          <div
            className={`grid gap-3 flex-1 content-center ${
              remoteTiles.length === 0
                ? 'grid-cols-1 max-w-2xl mx-auto w-full'
                : remoteTiles.length === 1
                  ? 'grid-cols-1 md:grid-cols-2'
                  : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
            }`}
          >
            {/* Local preview tile */}
            <div className="relative bg-[#0D1713] border border-[#0F4C3A]/60 rounded-lg overflow-hidden aspect-video flex items-center justify-center">
              {!audioOnly && !camOff ? (
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`w-full h-full object-cover ${facingMode === 'user' && !sharingScreen ? 'scale-x-[-1]' : ''}`}
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-white/80 p-4 text-center">
                  <div className="w-14 h-14 rounded-full bg-[#0F4C3A] border border-white/20 flex items-center justify-center font-serif text-xl font-semibold text-white">
                    {userName.trim().slice(0, 1).toUpperCase() || 'Y'}
                  </div>
                  <p className="text-xs font-medium text-white/90">You ({audioOnly ? 'Voice Only' : 'Camera Off'})</p>
                </div>
              )}
              <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 text-[11px] font-medium bg-black/60 text-white rounded truncate">
                  You · {userName}
                </span>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/60 text-white/90">
                  {micMuted ? <MicOff className="w-3 h-3 text-[#FDA29B]" /> : <Mic className="w-3 h-3 text-[#6CE9A6]" />}
                </span>
              </div>
            </div>

            {remoteTiles.map((tile) => (
              <RemoteVideoTile key={tile.uid} tile={tile} />
            ))}
          </div>

          {remoteTiles.length === 0 && (
            <p className="text-center text-xs text-white/75">
              You are live! Share the room invite via <strong>WhatsApp</strong> or wait for learners to tap{' '}
              <strong>Start Video &amp; Audio</strong> in room <span className="font-mono text-white">{roomId}</span>.
            </p>
          )}

          {/* Bottom Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => void handleToggleMic()}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                micMuted ? 'bg-[#B42318] text-white' : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              {micMuted ? 'Unmute' : 'Mute'}
            </button>

            {!audioOnly && (
              <>
                <button
                  type="button"
                  onClick={() => void handleToggleCam()}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                    camOff ? 'bg-[#B42318] text-white' : 'bg-white/15 text-white hover:bg-white/25'
                  }`}
                >
                  {camOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                  {camOff ? 'Turn Cam On' : 'Stop Cam'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleFlipCamera()}
                  title="Switch Front/Back Camera"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white/15 text-white hover:bg-white/25 rounded-lg cursor-pointer"
                >
                  <SwitchCamera className="w-4 h-4" />
                  <span className="hidden sm:inline">Flip</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => void handleToggleScreenShare()}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                sharingScreen ? 'bg-[#0F4C3A] text-white' : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              <MonitorUp className="w-4 h-4" />
              <span className="hidden sm:inline">{sharingScreen ? 'Stop Sharing' : 'Share Screen'}</span>
            </button>

            <button
              type="button"
              onClick={handleReconnect}
              title="Refresh video connections"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white/15 text-white hover:bg-white/25 rounded-lg cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span className="hidden sm:inline">Reconnect</span>
            </button>

            <button
              type="button"
              onClick={() => void stopAllMediaAndPeers(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#B42318] text-white hover:bg-[#912018] rounded-lg cursor-pointer"
            >
              <PhoneOff className="w-4 h-4" />
              Leave Call
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
