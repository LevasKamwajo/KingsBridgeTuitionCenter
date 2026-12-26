import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ArrowLeft,
  Circle,
  Download,
  Eraser,
  ExternalLink,
  Hand,
  Highlighter,
  LogOut,
  MessageSquare,
  Minus,
  PenTool,
  Send,
  Square,
  Trash2,
  Type,
  Undo2,
  Users,
  Video,
  FileText,
  Check,
} from 'lucide-react';
import type {ClassSession, ResourceItem} from '../types';
import {
  clearClassroomStrokes,
  deleteClassroomStroke,
  removeClassroomParticipant,
  sanitizeClassroomId,
  saveClassroomStroke,
  saveRoomTheme,
  sendClassroomMessage,
  subscribeToClassroom,
  upsertClassroomParticipant,
  type BoardTheme,
  type ClassroomMessage as ChatMessage,
  type ClassroomParticipant as Participant,
  type ClassroomStroke as WhiteboardStroke,
  type DrawTool,
  type StrokePoint,
} from '../lib/classroomService';

const PARTICIPANT_COLORS = ['#0F4C3A', '#1D4ED8', '#9C7125', '#7C3AED', '#BE123C', '#0369A1'];

interface LiveClassroomViewProps {
  session: ClassSession;
  resources: ResourceItem[];
  userId: string;
  userName: string;
  userRole: string;
  onBack: () => void;
  onSignOut?: () => void;
  onLogAttendance?: () => Promise<void>;
  isAuthenticated: boolean;
  initialStageMode?: 'whiteboard' | 'video';
}

const COLORS = ['#13201B', '#0F4C3A', '#1D4ED8', '#B42318', '#9C7125', '#FFFFFF'];

export function LiveClassroomView({
  session,
  resources,
  userId,
  userName,
  userRole,
  onBack,
  onSignOut,
  onLogAttendance,
  isAuthenticated,
  initialStageMode = 'whiteboard',
}: LiveClassroomViewProps) {
  const [stageMode, setStageMode] = useState<'whiteboard' | 'video'>(initialStageMode);
  const [sideTab, setSideTab] = useState<'chat' | 'people' | 'resources'>('chat');

  const [tool, setTool] = useState<DrawTool>('pen');
  const [color, setColor] = useState('#0F4C3A');
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [boardTheme, setBoardTheme] = useState<BoardTheme>('whiteboard');
  const [strokes, setStrokes] = useState<WhiteboardStroke[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [connected, setConnected] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [handRaised, setHandRaised] = useState(false);
  const [attendanceSaved, setAttendanceSaved] = useState(false);
  const [attendanceBusy, setAttendanceBusy] = useState(false);
  const [textDraft, setTextDraft] = useState<{x: number; y: number; value: string} | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const activeStrokeRef = useRef<WhiteboardStroke | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const roomId = sanitizeClassroomId(session.roomId || 'kb-general');
  const myColor = PARTICIPANT_COLORS[userId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % PARTICIPANT_COLORS.length];
  const sessionResources = resources.filter(
    (r) => r.courseTitle.toLowerCase() === session.courseTitle.toLowerCase() || resources.length <= 4,
  );

  // Real-time Firestore classroom sync (works on Netlify, GitHub Pages, and AI Studio)
  useEffect(() => {
    setSyncError('');
    if (!isAuthenticated) {
      setConnected(false);
      setMessages([
        {
          id: `welcome-${roomId}`,
          senderId: 'system',
          senderName: 'KingsBridge Classroom',
          senderRole: 'Host',
          text: 'Preview mode — you can draw locally here or open Live Video. Sign in through the portal to sync the whiteboard and chat live with your tutor and classmates.',
          timestamp: Date.now(),
        },
      ]);
      setParticipants([
        {
          clientId: userId,
          userId,
          name: userName,
          role: userRole,
          color: myColor,
          handRaised: false,
          joinedAt: Date.now(),
        },
      ]);
      return;
    }

    const unsub = subscribeToClassroom(roomId, {
      onTheme: (theme) => setBoardTheme(theme),
      onStrokes: (list) => setStrokes(list),
      onMessages: (list) => {
        if (list.length === 0) {
          setMessages([
            {
              id: `welcome-${roomId}`,
              senderId: 'system',
              senderName: 'KingsBridge Classroom',
              senderRole: 'Host',
              text: 'Live room ready. Draw on the shared whiteboard, switch to Live Video for screen sharing, or ask a question here.',
              timestamp: Date.now(),
            },
          ]);
        } else {
          setMessages(list);
        }
      },
      onParticipants: (list) => {
        setParticipants(list);
        const me = list.find((p) => p.userId === userId);
        if (me) setHandRaised(me.handRaised);
      },
      onStatus: (synced) => setConnected(synced),
      onError: (message) => setSyncError(message),
    });

    void upsertClassroomParticipant(roomId, {
      uid: userId,
      name: userName,
      role: userRole,
      color: myColor,
      handRaised: false,
    }).catch((err) => console.error('Could not join roster:', err));

    return () => {
      unsub();
      void removeClassroomParticipant(roomId, userId);
    };
  }, [isAuthenticated, roomId, userId, userName, userRole, myColor]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [messages.length, sideTab]);

  const drawStrokeOnCtx = useCallback(
    (ctx: CanvasRenderingContext2D, s: WhiteboardStroke, w: number, h: number) => {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (s.tool === 'eraser') {
        ctx.strokeStyle = boardTheme === 'chalkboard' ? '#192A24' : '#FFFFFF';
        ctx.lineWidth = s.width * 4;
      } else if (s.tool === 'highlighter') {
        ctx.strokeStyle = s.color;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = s.width * 5;
      } else {
        ctx.strokeStyle = s.color;
        ctx.fillStyle = s.color;
        ctx.lineWidth = s.width;
      }

      if ((s.tool === 'pen' || s.tool === 'highlighter' || s.tool === 'eraser') && s.points && s.points.length > 0) {
        ctx.beginPath();
        ctx.moveTo(s.points[0].x * w, s.points[0].y * h);
        for (let i = 1; i < s.points.length; i += 1) {
          ctx.lineTo(s.points[i].x * w, s.points[i].y * h);
        }
        ctx.stroke();
      } else if (s.tool === 'line' && s.startX !== undefined && s.startY !== undefined && s.endX !== undefined && s.endY !== undefined) {
        ctx.beginPath();
        ctx.moveTo(s.startX * w, s.startY * h);
        ctx.lineTo(s.endX * w, s.endY * h);
        ctx.stroke();
      } else if (s.tool === 'rect' && s.startX !== undefined && s.startY !== undefined && s.endX !== undefined && s.endY !== undefined) {
        ctx.strokeRect(s.startX * w, s.startY * h, (s.endX - s.startX) * w, (s.endY - s.startY) * h);
      } else if (s.tool === 'circle' && s.startX !== undefined && s.startY !== undefined && s.endX !== undefined && s.endY !== undefined) {
        const cx = ((s.startX + s.endX) / 2) * w;
        const cy = ((s.startY + s.endY) / 2) * h;
        const rx = Math.abs(s.endX - s.startX) * w * 0.5;
        const ry = Math.abs(s.endY - s.startY) * h * 0.5;
        ctx.beginPath();
        ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (s.tool === 'text' && s.text && s.startX !== undefined && s.startY !== undefined) {
        ctx.font = `${Math.max(14, s.width * 5)}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(s.text, s.startX * w, s.startY * h);
      }
      ctx.restore();
    },
    [boardTheme],
  );

  const renderCanvas = useCallback(
    (previewStroke?: WhiteboardStroke | null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);

      const w = rect.width;
      const h = rect.height;
      ctx.fillStyle = boardTheme === 'chalkboard' ? '#192A24' : '#FFFFFF';
      ctx.fillRect(0, 0, w, h);

      if (boardTheme === 'grid') {
        ctx.strokeStyle = '#E8EBE6';
        ctx.lineWidth = 1;
        const step = 28;
        ctx.beginPath();
        for (let x = step; x < w; x += step) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
        }
        for (let y = step; y < h; y += step) {
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
        }
        ctx.stroke();
      }

      for (const s of strokes) {
        drawStrokeOnCtx(ctx, s, w, h);
      }
      if (previewStroke) {
        drawStrokeOnCtx(ctx, previewStroke, w, h);
      }
      ctx.restore();
    },
    [strokes, boardTheme, drawStrokeOnCtx],
  );

  useEffect(() => {
    if (stageMode !== 'whiteboard') return;
    renderCanvas();
    const onResize = () => renderCanvas();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [renderCanvas, stageMode]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const emitStroke = (stroke: WhiteboardStroke) => {
    setStrokes((prev) => [...prev, stroke]);
    if (isAuthenticated) {
      void saveClassroomStroke(roomId, stroke).catch((err) => {
        console.error('Could not sync stroke:', err);
      });
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getNormalizedPoint(e);

    if (tool === 'text') {
      setTextDraft({x: pt.x, y: pt.y, value: ''});
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    activeStrokeRef.current = {
      id: `s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tool,
      color,
      width: strokeWidth,
      points: tool === 'pen' || tool === 'highlighter' || tool === 'eraser' ? [pt] : undefined,
      startX: pt.x,
      startY: pt.y,
      endX: pt.x,
      endY: pt.y,
      authorId: userId,
      authorName: userName,
      createdAt: Date.now(),
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    const pt = getNormalizedPoint(e);
    const s = activeStrokeRef.current;
    if (s.points) {
      s.points.push(pt);
    } else {
      s.endX = pt.x;
      s.endY = pt.y;
    }
    renderCanvas(s);
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    const finished = activeStrokeRef.current;
    isDrawingRef.current = false;
    activeStrokeRef.current = null;
    emitStroke(finished);
  };

  const canModerateBoard = !isAuthenticated || userRole === 'Founder / Director' || userRole === 'Tutor';

  const handleUndo = () => {
    const ownedLast = [...strokes].reverse().find((s) => s.authorId === userId);
    const last = canModerateBoard ? ownedLast || strokes[strokes.length - 1] : ownedLast;
    if (!last) return;
    setStrokes((prev) => prev.filter((s) => s.id !== last.id));
    if (isAuthenticated) {
      void deleteClassroomStroke(roomId, last.id).catch((err) => {
        console.error('Could not undo stroke:', err);
      });
    }
  };

  const handleClearBoard = () => {
    const targets = canModerateBoard ? strokes : strokes.filter((s) => s.authorId === userId);
    const ids = targets.map((s) => s.id);
    if (canModerateBoard) {
      setStrokes([]);
    } else {
      setStrokes((prev) => prev.filter((s) => s.authorId !== userId));
    }
    if (isAuthenticated && ids.length > 0) {
      void clearClassroomStrokes(roomId, ids).catch((err) => {
        console.error('Could not clear board:', err);
      });
    }
  };

  const handleThemeChange = (nextTheme: BoardTheme) => {
    setBoardTheme(nextTheme);
    if (nextTheme === 'chalkboard' && color === '#13201B') setColor('#FFFFFF');
    if (nextTheme !== 'chalkboard' && color === '#FFFFFF') setColor('#0F4C3A');
    if (isAuthenticated) {
      void saveRoomTheme(roomId, nextTheme).catch((err) => {
        console.error('Could not update theme:', err);
      });
    }
  };

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `kingsbridge-${roomId}-board.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    const id = `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    if (isAuthenticated) {
      void sendClassroomMessage(roomId, {
        id,
        senderId: userId,
        senderName: userName,
        senderRole: userRole,
        text: trimmed,
      }).catch((err) => console.error('Could not send message:', err));
    } else {
      setMessages((prev) => [
        ...prev,
        {id, senderId: userId, senderName: userName, senderRole: userRole, text: trimmed, timestamp: Date.now()},
      ]);
    }
    setChatInput('');
  };

  const handleToggleHand = () => {
    const next = !handRaised;
    setHandRaised(next);
    if (isAuthenticated) {
      void upsertClassroomParticipant(roomId, {
        uid: userId,
        name: userName,
        role: userRole,
        color: myColor,
        handRaised: next,
      }).catch((err) => console.error('Could not toggle hand:', err));
    }
  };

  const handleMarkAttendance = async () => {
    if (!onLogAttendance || attendanceBusy || attendanceSaved) return;
    setAttendanceBusy(true);
    try {
      await onLogAttendance();
      setAttendanceSaved(true);
    } finally {
      setAttendanceBusy(false);
    }
  };

  const jitsiRoomUrl = `https://meet.jit.si/KingsBridge-${roomId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const activeVideoUrl =
    session.meetingProvider === 'Jitsi Built-In' ? jitsiRoomUrl : session.meetingUrl || jitsiRoomUrl;

  return (
    <div className="min-h-screen bg-[#F9F9F7] flex flex-col">
      {/* Classroom Header */}
      <header className="sticky top-0 z-30 min-h-14 bg-white border-b border-[#E2E5DE] px-3 sm:px-4 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-4 shrink-0">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#13201B] bg-[#F9F9F7] border border-[#CBD0C8] rounded-md hover:bg-[#E8F0ED] hover:border-[#0F4C3A] hover:text-[#0F4C3A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Back</span>
          </button>
          <span className="text-[#E2E5DE] hidden sm:inline" aria-hidden="true">|</span>
          <div className="min-w-0">
            <h1 className="font-serif text-sm sm:text-base font-semibold text-[#13201B] truncate">
              {session.courseTitle}
            </h1>
            <p className="text-[11px] text-[#52605A] truncate">
              {session.subject} · {session.tutorName} · {session.dateLabel} ·{' '}
              {!isAuthenticated
                ? 'Local Preview'
                : syncError
                  ? 'Offline'
                  : connected
                    ? 'Live Synced'
                    : 'Connecting'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center p-0.5 bg-[#F1F2EE] rounded-md">
            <button
              type="button"
              onClick={() => setStageMode('whiteboard')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                stageMode === 'whiteboard' ? 'bg-white text-[#13201B] shadow-xs' : 'text-[#52605A]'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              Whiteboard
            </button>
            <button
              type="button"
              onClick={() => setStageMode('video')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                stageMode === 'video' ? 'bg-white text-[#13201B] shadow-xs' : 'text-[#52605A]'
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              Live Video
            </button>
          </div>

          <button
            type="button"
            onClick={handleToggleHand}
            className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              handRaised
                ? 'bg-[#FDF4E3] border-[#9C7125] text-[#7A5616]'
                : 'bg-white border-[#E2E5DE] text-[#52605A] hover:text-[#13201B]'
            }`}
          >
            <Hand className="w-3.5 h-3.5" />
            {handRaised ? 'Hand Raised' : 'Raise Hand'}
          </button>

          {isAuthenticated && onLogAttendance && (
            <button
              type="button"
              onClick={handleMarkAttendance}
              disabled={attendanceBusy || attendanceSaved}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0F4C3A] text-white rounded-md hover:bg-[#0B3A2C] disabled:opacity-70 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {attendanceSaved ? <Check className="w-3.5 h-3.5" /> : null}
              {attendanceSaved ? 'Attendance Logged' : attendanceBusy ? 'Saving...' : 'Mark Present'}
            </button>
          )}
          {isAuthenticated && onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Log out"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#B42318] border border-[#B42318]/25 bg-[#FEF3F2] rounded-md hover:bg-[#FEE4E2] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Log Out</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Split Stage + Side Deck */}
      <div className="flex-1 grid lg:grid-cols-12 min-h-[calc(100vh-3.5rem)]">
        {/* Stage (Whiteboard or Video) */}
        <section className="lg:col-span-8 xl:col-span-9 flex flex-col border-b lg:border-b-0 lg:border-r border-[#E2E5DE]">
          {stageMode === 'whiteboard' ? (
            <>
              {/* Whiteboard Toolbar */}
              <div className="bg-white border-b border-[#E2E5DE] px-4 py-2 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 overflow-x-auto">
                  {(
                    [
                      {id: 'pen', label: 'Pen', Icon: PenTool},
                      {id: 'highlighter', label: 'Highlight', Icon: Highlighter},
                      {id: 'line', label: 'Line', Icon: Minus},
                      {id: 'rect', label: 'Rect', Icon: Square},
                      {id: 'circle', label: 'Circle', Icon: Circle},
                      {id: 'text', label: 'Text', Icon: Type},
                      {id: 'eraser', label: 'Erase', Icon: Eraser},
                    ] as const
                  ).map(({id, label, Icon}) => (
                    <button
                      key={id}
                      type="button"
                      title={label}
                      onClick={() => setTool(id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        tool === id
                          ? 'bg-[#0F4C3A] text-white'
                          : 'text-[#52605A] hover:bg-[#F1F2EE] hover:text-[#13201B]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span className="hidden xl:inline">{label}</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    {COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Color ${hex}`}
                        onClick={() => setColor(hex)}
                        className={`w-5 h-5 rounded-full border cursor-pointer ${
                          color === hex ? 'ring-2 ring-offset-1 ring-[#0F4C3A] border-[#13201B]' : 'border-[#CBD0C8]'
                        }`}
                        style={{backgroundColor: hex}}
                      />
                    ))}
                  </div>

                  <label className="hidden sm:flex items-center gap-1.5 text-[11px] text-[#52605A]">
                    <span>Size {strokeWidth}</span>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={strokeWidth}
                      onChange={(e) => setStrokeWidth(Number(e.target.value))}
                      className="w-16 accent-[#0F4C3A]"
                    />
                  </label>

                  <select
                    value={boardTheme}
                    onChange={(e) => handleThemeChange(e.target.value as BoardTheme)}
                    className="text-xs border border-[#E2E5DE] rounded px-2 py-1 bg-white text-[#13201B]"
                  >
                    <option value="whiteboard">Whiteboard</option>
                    <option value="grid">Graph Grid</option>
                    <option value="chalkboard">Chalkboard</option>
                  </select>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Undo"
                      onClick={handleUndo}
                      className="p-1.5 text-[#52605A] hover:text-[#13201B] hover:bg-[#F1F2EE] rounded cursor-pointer"
                    >
                      <Undo2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      title="Export PNG"
                      onClick={handleExportPng}
                      className="p-1.5 text-[#52605A] hover:text-[#13201B] hover:bg-[#F1F2EE] rounded cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      title="Clear Board"
                      onClick={handleClearBoard}
                      className="p-1.5 text-[#B42318] hover:bg-[#FEE4E2] rounded cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Interactive Canvas Surface */}
              <div className="relative flex-1 min-h-[420px] overflow-hidden select-none">
                <canvas
                  ref={canvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerLeave={handlePointerUp}
                  className="w-full h-full block touch-none cursor-crosshair"
                />
                {textDraft && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const val = textDraft.value.trim();
                      if (val) {
                        emitStroke({
                          id: `s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                          tool: 'text',
                          color,
                          width: strokeWidth,
                          startX: textDraft.x,
                          startY: textDraft.y,
                          text: val.slice(0, 200),
                          authorId: userId,
                          authorName: userName,
                          createdAt: Date.now(),
                        });
                      }
                      setTextDraft(null);
                    }}
                    className="absolute z-10 flex items-center gap-1.5 bg-white border border-[#E2E5DE] shadow-md rounded-md p-1.5"
                    style={{
                      left: `${Math.min(72, Math.max(4, textDraft.x * 100))}%`,
                      top: `${Math.min(82, Math.max(4, textDraft.y * 100))}%`,
                    }}
                  >
                    <input
                      autoFocus
                      type="text"
                      value={textDraft.value}
                      onChange={(e) => setTextDraft({...textDraft, value: e.target.value})}
                      placeholder="Type equation or note..."
                      className="px-2 py-1 text-xs border border-[#E2E5DE] rounded focus:outline-none focus:border-[#0F4C3A] w-44"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1 text-xs font-semibold bg-[#0F4C3A] text-white rounded cursor-pointer"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => setTextDraft(null)}
                      className="px-1.5 py-1 text-xs text-[#52605A] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </form>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 bg-[#13201B] flex flex-col">
              {session.meetingProvider === 'Jitsi Built-In' ? (
                <div className="flex-1 flex flex-col">
                  <div className="px-4 py-2.5 bg-[#0D1713] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-white/80">
                    <span>{session.subject} · Embedded Jitsi Room · Room ID: <span className="font-mono">{roomId}</span></span>
                    <a
                      href={activeVideoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-white underline underline-offset-4"
                    >
                      Open in new tab
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                  <iframe
                    src={`${jitsiRoomUrl}#userInfo.displayName="${encodeURIComponent(userName)}"`}
                    title={`Live video classroom for ${session.courseTitle}`}
                    allow="camera; microphone; fullscreen; display-capture; autoplay"
                    className="w-full flex-1 min-h-[480px] border-0"
                  />
                </div>
              ) : (
                <div className="flex-1 flex items-center justify-center p-8">
                  <div className="max-w-md w-full bg-white rounded-lg p-8 text-center space-y-4">
                    <Video className="w-10 h-10 text-[#0F4C3A] mx-auto" />
                    <h2 className="font-serif text-2xl font-semibold text-[#13201B]">
                      {session.meetingProvider} Session
                    </h2>
                    <p className="text-sm text-[#52605A]">
                      This class is linked to an external {session.meetingProvider} room. Launch the call below while keeping the shared whiteboard and chat open here.
                    </p>
                    <a
                      href={activeVideoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#0F4C3A] text-white rounded-md hover:bg-[#0B3A2C]"
                    >
                      Join {session.meetingProvider} Call
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right Side Deck: Chat / People / Resources */}
        <aside className="lg:col-span-4 xl:col-span-3 bg-white flex flex-col max-h-[600px] lg:max-h-[calc(100vh-3.5rem)]">
          <div className="grid grid-cols-3 border-b border-[#E2E5DE] text-xs font-medium">
            <button
              type="button"
              onClick={() => setSideTab('chat')}
              className={`py-3 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                sideTab === 'chat' ? 'border-[#0F4C3A] text-[#13201B]' : 'border-transparent text-[#52605A]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Chat
            </button>
            <button
              type="button"
              onClick={() => setSideTab('people')}
              className={`py-3 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                sideTab === 'people' ? 'border-[#0F4C3A] text-[#13201B]' : 'border-transparent text-[#52605A]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              People ({participants.length})
            </button>
            <button
              type="button"
              onClick={() => setSideTab('resources')}
              className={`py-3 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                sideTab === 'resources' ? 'border-[#0F4C3A] text-[#13201B]' : 'border-transparent text-[#52605A]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Notes
            </button>
          </div>

          {sideTab === 'chat' && (
            <>
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((m) => (
                  <div key={m.id} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-[11px] text-[#52605A]">
                      <span className="font-semibold text-[#13201B]">
                        {m.senderName} <span className="font-normal text-[#52605A]">· {m.senderRole}</span>
                      </span>
                      <span className="font-mono tabular-nums">
                        {new Date(m.timestamp).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
                      </span>
                    </div>
                    <p className="text-sm text-[#13201B] leading-relaxed break-words">{m.text}</p>
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>
              <form onSubmit={handleSendChat} className="p-3 border-t border-[#E2E5DE] flex items-center gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask a question or post notes..."
                  className="flex-1 px-3 py-2 text-sm border border-[#E2E5DE] rounded-md focus:outline-none focus:border-[#0F4C3A]"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  className="p-2 bg-[#0F4C3A] text-white rounded-md hover:bg-[#0B3A2C] cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )}

          {sideTab === 'people' && (
            <div className="flex-1 overflow-y-auto p-4 divide-y divide-[#E2E5DE]">
              {participants.length === 0 ? (
                <p className="text-sm text-[#52605A] py-4">Connecting to live room roster...</p>
              ) : (
                participants.map((p) => (
                  <div key={p.clientId} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#13201B] truncate">{p.name}</p>
                      <p className="text-xs text-[#52605A]">{p.role}</p>
                    </div>
                    {p.handRaised && (
                      <span className="text-xs font-medium text-[#7A5616] whitespace-nowrap shrink-0">
                        Hand Raised
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {sideTab === 'resources' && (
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {sessionResources.length === 0 ? (
                <p className="text-sm text-[#52605A]">No handouts attached to this class yet.</p>
              ) : (
                sessionResources.map((res) => (
                  <div key={res.id} className="border-b border-[#E2E5DE] pb-4 last:border-b-0 space-y-1">
                    <p className="text-[11px] text-[#52605A]">{res.kind} · {res.authorName}</p>
                    <h3 className="text-sm font-semibold text-[#13201B]">{res.title}</h3>
                    <p className="text-xs text-[#52605A] leading-relaxed">{res.summary}</p>
                    {res.url && (
                      <a
                        href={res.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F4C3A] underline underline-offset-4 pt-1"
                      >
                        Open Link
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
