import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock, Flame, Lock, ShieldAlert, Sparkles, Swords, Trophy, Users,
  Volume2, VolumeX, Zap, Crown, Star, ChevronRight, TrendingUp,
} from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');

const CHARACTERS = [
  { emoji: '🐺', name: "Bo'ri" },
  { emoji: '🦊', name: 'Tulki' },
  { emoji: '🐧', name: 'Pingvin' },
  { emoji: '🦉', name: 'Boyqush' },
  { emoji: '🐻‍❄️', name: 'Oq ayiq' },
  { emoji: '🦌', name: "Bug'u" },
  { emoji: '🐉', name: 'Ajdarho' },
  { emoji: '🤖', name: 'Robot' },
];

const GAME_MODES = [
  {
    id: 'gold', icon: '🪙', title: 'Oltin Xazina',
    desc: "To'g'ri javobdan keyin 3 ta sandiqdan birini oching: oltin, ×1.5 yoki o'g'irlash!",
    accent: '#f59e0b',
  },
  {
    id: 'hack', icon: '💻', title: 'Kiber-Hujum',
    desc: "Sinfdoshingiz ballining 22% ini Hack qilib tortib oling yoki xavfsiz ball yig'ing!",
    accent: '#10b981',
  },
  {
    id: 'blizzard', icon: '❄️', title: "Qor Bo'roni",
    desc: "Ketma-ket to'g'ri javoblar (🔥 Combo ×2.25) va tezkorlik poygasi!",
    accent: '#0ea5e9',
  },
];

/* ===================== Anti-cheat canvas ===================== */
function ProtectedCanvasText({
  text, watermark = '', fontSize = 15, fontWeight = '600',
  color = '#0f172a', bgColor = '#ffffff', drawNoise = false,
}) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const container = wrapRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const width = Math.max(container.clientWidth || 280, 210);
    const padX = 12;
    const padY = 10;
    const lineHeight = Math.round(fontSize * 1.42);
    const ctx = canvas.getContext('2d');
    const fontStr = `${fontWeight} ${fontSize}px Inter, -apple-system, sans-serif`;
    ctx.font = fontStr;

    const maxW = width - padX * 2;
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let current = '';

    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width <= maxW) current = test;
      else { if (current) lines.push(current); current = w; }
    }
    if (current) lines.push(current);
    if (lines.length === 0) lines.push('');

    const height = padY * 2 + lines.length * lineHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, width, height);

    if (drawNoise) {
      ctx.strokeStyle = 'rgba(14, 165, 233, 0.08)';
      ctx.lineWidth = 1;
      for (let y = 8; y < height; y += 16) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y + 6);
        ctx.stroke();
      }
    }

    if (watermark) {
      ctx.save();
      ctx.font = '700 10px Inter, sans-serif';
      ctx.fillStyle = 'rgba(2, 132, 199, 0.14)';
      ctx.translate(width / 2, height / 2);
      ctx.rotate(-0.16);
      ctx.textAlign = 'center';
      ctx.fillText(watermark, 0, 0);
      ctx.restore();
    }

    ctx.font = fontStr;
    ctx.fillStyle = color;
    ctx.textBaseline = 'top';
    lines.forEach((line, idx) => ctx.fillText(line, padX, padY + idx * lineHeight));
  }, [text, watermark, fontSize, fontWeight, color, bgColor, drawNoise]);

  return (
    <div ref={wrapRef} className="w-full select-none pointer-events-none">
      <canvas ref={canvasRef} className="block rounded-lg" />
    </div>
  );
}

/* ===================== Ovoz tizimi ===================== */
const SOUND_KEY = 'viktorina_sound_muted';

function useSound() {
  const [muted, setMuted] = useState(() => {
    try { return localStorage.getItem(SOUND_KEY) === '1'; } catch { return false; }
  });
  const ctxRef = useRef(null);

  const getCtx = useCallback(() => {
    if (!ctxRef.current) {
      try { ctxRef.current = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
    }
    if (ctxRef.current?.state === 'suspended') ctxRef.current.resume().catch(() => {});
    return ctxRef.current;
  }, []);

  const play = useCallback((type) => {
    if (muted) return;
    const ctx = getCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const tone = (freq, start, dur, vol = 0.1, wave = 'sine') => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, now + start);
        gain.gain.exponentialRampToValueAtTime(vol, now + start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(now + start); osc.stop(now + start + dur + 0.05);
      };
      switch (type) {
        case 'click': tone(700, 0, 0.06, 0.05, 'square'); break;
        case 'select': tone(880, 0, 0.07, 0.07); tone(1240, 0.05, 0.1, 0.07); break;
        case 'correct': [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.25, 0.09)); break;
        case 'wrong': tone(220, 0, 0.15, 0.1, 'sawtooth'); tone(160, 0.1, 0.25, 0.1, 'sawtooth'); break;
        case 'chest': tone(600, 0, 0.08, 0.07); tone(900, 0.06, 0.08, 0.08); tone(1300, 0.12, 0.22, 0.09); break;
        case 'hack': tone(300, 0, 0.1, 0.08, 'square'); tone(450, 0.08, 0.12, 0.09, 'square'); tone(600, 0.16, 0.2, 0.08, 'square'); break;
        case 'win': [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.13, 0.4, 0.1)); break;
        case 'tick': tone(1000, 0, 0.04, 0.04, 'square'); break;
      }
    } catch { /* silent */ }
  }, [muted, getCtx]);

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      try { localStorage.setItem(SOUND_KEY, next ? '1' : '0'); } catch { /* ignore */ }
      return next;
    });
  }, []);

  return { muted, toggleMute, play };
}

function SoundToggle({ muted, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="fixed top-3 right-3 z-[100] w-12 h-12 rounded-full flex items-center justify-center transition-all hover:scale-110 active:scale-90 shadow-2xl border-2"
      style={{
        background: muted ? 'rgba(255,255,255,0.95)' : 'linear-gradient(135deg, #a855f7, #ec4899)',
        borderColor: muted ? 'rgba(148,163,184,0.4)' : 'rgba(255,255,255,0.5)',
        boxShadow: muted ? '0 4px 20px rgba(0,0,0,0.15)' : '0 4px 24px rgba(236,72,153,0.5)',
      }}
      aria-label={muted ? 'Ovozni yoqish' : "Ovozni o'chirish"}
    >
      {muted ? <VolumeX size={22} className="text-slate-500" /> : <Volume2 size={22} className="text-white drop-shadow" />}
    </button>
  );
}

function useKeyframes() {
  useEffect(() => {
    const id = 'viktorina-keyframes';
    if (document.getElementById(id)) return;
    const style = document.createElement('style');
    style.id = id;
    style.textContent = `
      @keyframes vik-shake { 0%,100%{transform:translateX(0)} 20%,60%{transform:translateX(-10px)} 40%,80%{transform:translateX(10px)} }
      @keyframes vik-pop { 0%{transform:scale(0.7);opacity:0} 60%{transform:scale(1.06)} 100%{transform:scale(1);opacity:1} }
      @keyframes vik-float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-10px)} }
      @keyframes vik-shine { 0%{background-position:-200% center} 100%{background-position:200% center} }
      @keyframes vik-rainbow { 0%{background-position:0% 50%} 50%{background-position:100% 50%} 100%{background-position:0% 50%} }
      @keyframes vik-bounce { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-18px)} }
      @keyframes vik-confetti { 0%{transform:translateY(-20px) rotate(0);opacity:1} 100%{transform:translateY(105vh) rotate(900deg);opacity:0} }
      @keyframes vik-glow { 0%,100%{box-shadow:0 0 24px rgba(168,85,247,0.5)} 50%{box-shadow:0 0 48px rgba(236,72,153,0.75)} }
      @keyframes vik-wiggle { 0%,100%{transform:rotate(0)} 25%{transform:rotate(-10deg)} 75%{transform:rotate(10deg)} }
      @keyframes vik-rise { 0%{transform:translateY(60px) scale(0.7);opacity:0} 100%{transform:translateY(0) scale(1);opacity:1} }
      @keyframes vik-crown-pop { 0%{transform:scale(0) rotate(-180deg);opacity:0} 70%{transform:scale(1.2) rotate(10deg)} 100%{transform:scale(1) rotate(0);opacity:1} }
      .vik-rainbow-bg { background: linear-gradient(270deg, #8b5cf6, #ec4899, #f97316, #06b6d4, #8b5cf6); background-size: 400% 400%; animation: vik-rainbow 14s ease infinite; }
      .vik-rainbow-text { background: linear-gradient(90deg, #fbbf24, #ec4899, #8b5cf6, #06b6d4, #fbbf24); background-size: 200% auto; -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; animation: vik-shine 4s linear infinite; }
      .vik-pop { animation: vik-pop 0.45s cubic-bezier(0.34,1.56,0.64,1) both; }
      .vik-shake { animation: vik-shake 0.5s ease; }
      .vik-float { animation: vik-float 3s ease-in-out infinite; }
      .vik-bounce { animation: vik-bounce 1.6s ease-in-out infinite; }
      .vik-glow { animation: vik-glow 2.4s ease-in-out infinite; }
      .vik-wiggle { animation: vik-wiggle 1s ease-in-out infinite; }
      .vik-rise { animation: vik-rise 0.6s cubic-bezier(0.34,1.56,0.64,1) both; }
      .vik-crown-pop { animation: vik-crown-pop 0.9s cubic-bezier(0.34,1.56,0.64,1) both; }
      .vik-shine-overlay::before {
        content:''; position:absolute; inset:0; border-radius:inherit;
        background: linear-gradient(110deg, transparent 30%, rgba(255,255,255,0.6) 50%, transparent 70%);
        background-size: 200% 100%; animation: vik-shine 3s linear infinite; pointer-events:none; mix-blend-mode:overlay;
      }
    `;
    document.head.appendChild(style);
  }, []);
}

function Confetti({ count = 60 }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }).map((_, i) => ({
        id: i,
        left: Math.random() * 100,
        delay: Math.random() * 2.5,
        duration: 2.6 + Math.random() * 2.4,
        color: ['#fbbf24', '#ec4899', '#8b5cf6', '#06b6d4', '#10b981', '#f97316', '#ef4444'][i % 7],
        size: 8 + Math.random() * 10,
        round: Math.random() > 0.5,
      })),
    [count],
  );
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-40">
      {pieces.map((p) => (
        <span
          key={p.id}
          style={{
            position: 'absolute', left: `${p.left}%`, top: '-20px',
            width: p.size, height: p.size, background: p.color,
            borderRadius: p.round ? '50%' : '2px',
            animation: `vik-confetti ${p.duration}s linear ${p.delay}s infinite`,
            boxShadow: `0 0 8px ${p.color}`,
          }}
        />
      ))}
    </div>
  );
}

function Screen({ children, className = '', style, muted, toggleMute }) {
  return (
    <div className={className} style={style}>
      <SoundToggle muted={muted} onToggle={toggleMute} />
      {children}
    </div>
  );
}

/* ===================== MAIN APP ===================== */
export default function ViktorinaApp() {
  usePageTitle('⚡ Viktorina Arena');
  useKeyframes();
  const { muted, toggleMute, play } = useSound();

  const [initData, setInitData] = useState('');
  const [roomId, setRoomId] = useState('');
  const [arena, setArena] = useState(null);
  const [stage, setStage] = useState('loading');
  const [avatar, setAvatar] = useState('🐺');
  const [vote, setVote] = useState('gold');
  const [ready, setReady] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  const [qTimeLeft, setQTimeLeft] = useState(30);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [actionData, setActionData] = useState(null);
  const [violationReason, setViolationReason] = useState('');

  const stageRef = useRef(stage);
  const roomRef = useRef(roomId);
  const qStartRef = useRef(Date.now());
  const baseSizeRef = useRef({ w: window.innerWidth, h: window.innerHeight });

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { roomRef.current = roomId; }, [roomId]);

  const fetchState = useCallback(async (dataStr, rId) => {
    const res = await fetch(
      `${API_URL}/api/viktorina/state?room_id=${encodeURIComponent(rId || '')}`,
      { headers: { 'X-Telegram-Init-Data': dataStr } },
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Xatolik');
    setArena(data);
    setRoomId(data.room_id);
    if (data.me && typeof data.me.ready === 'boolean') setReady(data.me.ready);
    if (data.me?.violated) { setStage('violation'); return data; }
    if (data.me?.finished && stageRef.current !== 'action' && stageRef.current !== 'feedback') {
      setStage('podium'); return data;
    }
    if (data.status === 'lobby') setStage('lobby');
    else if (data.status === 'playing' && !['action', 'feedback', 'podium', 'violation'].includes(stageRef.current)) {
      setStage('playing');
    }
    return data;
  }, []);

  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    if (!tg || !tg.initData) { setStage('outside'); return; }
    tg.ready(); tg.expand();
    if (typeof tg.enableClosingConfirmation === 'function') tg.enableClosingConfirmation();
    setInitData(tg.initData);

    fetch(`${API_URL}/api/viktorina/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Telegram-Init-Data': tg.initData },
      body: JSON.stringify({ room_id: '', avatar: '🐺', vote: 'gold' }),
    })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.detail || 'Xatolik');
        setRoomId(d.room_id);
        return fetchState(tg.initData, d.room_id);
      })
      .catch((err) => { setErrMsg(err.message || "Kirib bo'lmadi"); setStage('outside'); });
  }, [fetchState]);

  useEffect(() => {
    if (!initData || !roomId) return;
    if (stage !== 'lobby' && stage !== 'podium') return;
    const ms = stage === 'lobby' ? 1200 : 3000;
    const id = setInterval(() => { fetchState(initData, roomId).catch(() => {}); }, ms);
    return () => clearInterval(id);
  }, [initData, roomId, stage, fetchState]);

  const triggerViolation = useCallback(async (reason) => {
    if (!['playing', 'action', 'feedback'].includes(stageRef.current)) return;
    stageRef.current = 'violation';
    setStage('violation');
    setViolationReason(reason);
    try {
      await fetch(`${API_URL}/api/viktorina/violation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Telegram-Init-Data': initData },
        body: JSON.stringify({ room_id: roomRef.current, reason }),
      });
    } catch { /* ignore */ }
  }, [initData]);

  useEffect(() => {
    if (!['playing', 'action', 'feedback'].includes(stage)) return;
    baseSizeRef.current = { w: window.innerWidth, h: window.innerHeight };

    const block = (e) => { e.preventDefault(); e.stopPropagation(); return false; };
    const onVis = () => { if (document.hidden) triggerViolation('Ilovadan chiqish aniqlandi'); };
    const onBlur = () => triggerViolation("Ekran fokusi yo'qoldi (boshqa ilova / AI ochildi)");
    const onKey = (e) => {
      const k = (e.key || '').toLowerCase();
      if (k === 'printscreen') { e.preventDefault(); triggerViolation('Skrinshot tugmasi bosildi'); }
      else if (k === 'f12' || ((e.ctrlKey || e.metaKey) && ['c', 'x', 'v', 'u', 's', 'a'].includes(k))) {
        e.preventDefault();
      }
    };
    const onResize = () => {
      const wr = window.innerWidth / Math.max(baseSizeRef.current.w, 1);
      const hr = window.innerHeight / Math.max(baseSizeRef.current.h, 1);
      if (wr < 0.78 || hr < 0.62) triggerViolation("Ekran bo'lish (Split-screen) aniqlandi");
    };
    const tg = window.Telegram?.WebApp;
    const onDeact = () => triggerViolation('Telegram oynasi faolsizlantirildi');

    document.addEventListener('copy', block);
    document.addEventListener('cut', block);
    document.addEventListener('paste', block);
    document.addEventListener('contextmenu', block);
    document.addEventListener('selectstart', block);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', onBlur);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    tg?.onEvent?.('deactivated', onDeact);

    return () => {
      document.removeEventListener('copy', block);
      document.removeEventListener('cut', block);
      document.removeEventListener('paste', block);
      document.removeEventListener('contextmenu', block);
      document.removeEventListener('selectstart', block);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      tg?.offEvent?.('deactivated', onDeact);
    };
  }, [stage, triggerViolation]);

  const sendAnswer = useCallback(async (chosenIdx) => {
    if (busy || !arena?.question) return;
    setBusy(true);
    play('click');
    const elapsed = (Date.now() - qStartRef.current) / 1000;
    try {
      const res = await fetch(`${API_URL}/api/viktorina/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Telegram-Init-Data': initData },
        body: JSON.stringify({
          room_id: roomId,
          q_index: arena.question.index,
          chosen: chosenIdx,
          elapsed_sec: elapsed,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Xato');
      play(data.is_correct ? 'correct' : 'wrong');
      if (data.action_required) { setActionData(data); setStage('action'); }
      else { setFeedback(data); setStage('feedback'); }
    } catch (err) { setErrMsg(err.message || 'Xatolik'); }
    finally { setBusy(false); }
  }, [busy, arena, initData, roomId, play]);

  useEffect(() => {
    if (stage !== 'playing' || !arena?.question) return;
    qStartRef.current = Date.now();
    setQTimeLeft(arena.per_question_sec || 30);
  }, [stage, arena?.question?.index, arena?.per_question_sec]);

  useEffect(() => {
    if (stage !== 'playing' || !arena?.question || busy) return;
    if (qTimeLeft <= 0) { sendAnswer(-1); return; }
    if (qTimeLeft <= 5 && qTimeLeft > 0) play('tick');
    const t = setTimeout(() => setQTimeLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [stage, qTimeLeft, arena?.question, busy, sendAnswer, play]);

  useEffect(() => { if (stage === 'podium') play('win'); }, [stage, play]);

  const updateLobbyChoice = async (nextAvatar, nextVote, nextReady = ready) => {
    play('select');
    setAvatar(nextAvatar);
    setVote(nextVote);
    setReady(nextReady);
    try {
      await fetch(`${API_URL}/api/viktorina/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Telegram-Init-Data': initData },
        body: JSON.stringify({ room_id: roomId, avatar: nextAvatar, vote: nextVote, ready: nextReady }),
      });
      await fetchState(initData, roomId);
    } catch { /* ignore */ }
  };

  const handleAction = async (choice) => {
    if (busy || !actionData) return;
    setBusy(true);
    play(actionData.action_required === 'chest' ? 'chest' : 'hack');
    try {
      const res = await fetch(`${API_URL}/api/viktorina/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Telegram-Init-Data': initData },
        body: JSON.stringify({
          room_id: roomId,
          action_type: actionData.action_required,
          choice: String(choice),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Xato');
      play('correct');
      setFeedback({
        is_correct: true,
        explain: actionData.explain,
        gained: data.score - (arena?.me?.score || 0),
        customMessage: data.message,
        score: data.score,
        finished: data.finished,
      });
      setActionData(null);
      setStage('feedback');
    } catch (err) { setErrMsg(err.message); }
    finally { setBusy(false); }
  };

  const goNextQuestion = async () => {
    play('click');
    const nextState = await fetchState(initData, roomId);
    setFeedback(null);
    if (nextState.me?.finished) setStage('podium');
    else setStage('playing');
  };

  const startNewGame = useCallback(async () => {
    try {
      play('click');
      setReady(false);
      const res = await fetch(`${API_URL}/api/viktorina/restart`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Telegram-Init-Data': initData,
        },
        body: JSON.stringify({ room_id: roomId, avatar, vote, ready: false }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Xatolik');
      setFeedback(null);
      setActionData(null);
      await fetchState(initData, data.room_id);
    } catch (err) { setErrMsg(err.message); }
  }, [initData, avatar, vote, play, fetchState, roomId]);

  /* ===================== LOADING ===================== */
  if (stage === 'loading') {
    return (
      <Screen muted={muted} toggleMute={toggleMute} className="min-h-screen vik-rainbow-bg flex items-center justify-center p-6 overflow-hidden">
        <div className="text-center relative">
          <div className="relative w-32 h-32 mx-auto mb-6">
            <div className="absolute inset-0 rounded-full border-4 border-white/30" />
            <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-white border-r-white animate-spin" />
            <div className="absolute inset-3 rounded-full border-4 border-transparent border-b-pink-300 border-l-yellow-300 animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.6s' }} />
            <div className="absolute inset-0 flex items-center justify-center text-5xl vik-bounce">⚡</div>
          </div>
          <p className="text-white font-black text-lg tracking-wide drop-shadow-lg vik-pop">
            Viktorina Arenaga kirilmoqda...
          </p>
        </div>
      </Screen>
    );
  }

  /* ===================== OUTSIDE ===================== */
  if (stage === 'outside') {
    return (
      <Screen muted={muted} toggleMute={toggleMute} className="min-h-screen vik-rainbow-bg flex items-center justify-center p-5">
        <div className="bg-white/95 backdrop-blur rounded-3xl p-8 max-w-sm text-center shadow-2xl vik-pop vik-glow">
          <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center mb-4 vik-float">
            <Lock size={40} className="text-white" />
          </div>
          <h1 className="text-2xl font-black vik-rainbow-text mb-2">Viktorina Arena</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {errMsg || "Guruhdagi «⚡ Viktorina» tugmasi orqali Telegram ichidan kiring."}
          </p>
        </div>
      </Screen>
    );
  }

  /* ===================== VIOLATION ===================== */
  if (stage === 'violation') {
    return (
      <Screen muted={muted} toggleMute={toggleMute} className="min-h-screen bg-gradient-to-b from-red-950 via-red-900 to-slate-950 text-white flex items-center justify-center p-5">
        <div className="bg-red-900/50 backdrop-blur-xl border-2 border-red-400/50 rounded-3xl p-8 max-w-sm w-full text-center vik-shake shadow-[0_0_80px_rgba(239,68,68,0.6)]">
          <div className="w-24 h-24 mx-auto rounded-full bg-red-500/20 flex items-center justify-center mb-4 vik-wiggle">
            <ShieldAlert size={56} className="text-red-400" />
          </div>
          <h1 className="text-3xl font-black mb-3 text-red-100">🚨 Nazorat buzildi!</h1>
          <p className="text-base text-red-100 mb-4 font-semibold">{violationReason}</p>
          <div className="bg-red-950/60 rounded-xl p-3">
            <p className="text-xs text-red-200/90 leading-relaxed">
              Ballingiz <b>0</b> ga tushirildi va <b>10 daqiqalik</b> cheklov qo'yildi.
            </p>
          </div>
        </div>
      </Screen>
    );
  }

  /* ===================== LOBBY ===================== */
  if (stage === 'lobby' && arena) {
    const joinedCount = arena.lobby_players?.length || 0;
    const readyCount = arena.ready_count || 0;
    const minPlayers = arena.min_players || 5;
    const waitingPlayers = joinedCount < minPlayers;
    const progressPct = Math.min(100, (joinedCount / minPlayers) * 100);

    return (
      <Screen muted={muted} toggleMute={toggleMute} className="min-h-screen pb-10" style={{ background: 'linear-gradient(135deg, #1e1b4b 0%, #4c1d95 50%, #831843 100%)' }}>
        <div className="max-w-md mx-auto px-4 pt-14 space-y-4">
          <div className="relative rounded-3xl overflow-hidden vik-pop">
            <div className="vik-rainbow-bg absolute inset-0 opacity-90" />
            <div className="absolute inset-0 bg-black/30" />
            <div className="relative p-6 text-white text-center">
              <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest bg-white/20 backdrop-blur px-3 py-1.5 rounded-full mb-3">
                <Sparkles size={14} /> Boshlanishiga
              </div>
              <div className="relative inline-block">
                <div className="text-7xl font-black tracking-tighter drop-shadow-2xl">
                  {waitingPlayers ? arena.wait_seconds_left : '🎮'}
                </div>
                {waitingPlayers && <div className="text-lg font-bold">soniya</div>}
              </div>
              {waitingPlayers && (
                <div className="mt-4">
                  <div className="flex justify-between text-[11px] font-bold mb-1.5">
                    <span>👥 O'yinchilar</span>
                    <span>{joinedCount}/{minPlayers}</span>
                  </div>
                  <div className="h-3 bg-black/40 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${progressPct}%`,
                        background: 'linear-gradient(90deg, #fbbf24, #ec4899, #8b5cf6)',
                        boxShadow: '0 0 15px rgba(236,72,153,0.8)',
                      }}
                    />
                  </div>
                </div>
              )}
              <p className="text-xs text-white/90 mt-3 font-semibold">
                {waitingPlayers
                  ? `5 ta bo'lmasa ham, hamma «Hozir boshlash» ni bossa boshlanadi!`
                  : "Personaj tanlang va o'yin rejimiga ovoz bering!"}
              </p>
            </div>
          </div>

          <div className="bg-white/95 backdrop-blur-xl rounded-3xl p-5 shadow-2xl vik-pop">
            <h2 className="text-xs font-black uppercase tracking-widest text-purple-600 mb-3 flex items-center gap-1.5">
              <Star size={14} /> 1️⃣ Personajni tanlang
            </h2>
            <div className="grid grid-cols-4 gap-2">
              {CHARACTERS.map((c) => {
                const active = avatar === c.emoji;
                return (
                  <button
                    key={c.emoji}
                    type="button"
                    onClick={() => updateLobbyChoice(c.emoji, vote, ready)}
                    className={`relative p-2.5 rounded-2xl text-center transition-all ${active ? 'scale-105 shadow-lg' : 'hover:scale-105'}`}
                    style={{
                      background: active
                        ? 'linear-gradient(135deg, #a855f7, #ec4899)'
                        : 'linear-gradient(135deg, #f1f5f9, #e2e8f0)',
                      boxShadow: active ? '0 8px 24px rgba(236,72,153,0.5)' : '0 2px 8px rgba(0,0,0,0.05)',
                    }}
                  >
                    <div className="text-3xl">{c.emoji}</div>
                    <div className={`text-[10px] font-black mt-1 ${active ? 'text-white' : 'text-slate-700'}`}>
                      {c.name}
                    </div>
                    {active && (
                      <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-yellow-400 flex items-center justify-center text-[10px] font-black shadow">✓</div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white/95 backdrop-blur-xl rounded-3xl p-5 shadow-2xl vik-pop">
            <h2 className="text-xs font-black uppercase tracking-widest text-purple-600 mb-3 flex items-center gap-1.5">
              <Zap size={14} /> 2️⃣ O'yin rejimi (ovoz bering)
            </h2>
            <div className="space-y-2.5">
              {GAME_MODES.map((m) => {
                const count = arena.votes?.[m.id] || 0;
                const active = vote === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => updateLobbyChoice(avatar, m.id, ready)}
                    className={`w-full p-3 rounded-2xl text-left transition-all flex items-center justify-between gap-3 relative overflow-hidden ${active ? 'scale-[1.02] shadow-lg' : 'hover:scale-[1.01]'}`}
                    style={{
                      background: active
                        ? `linear-gradient(135deg, ${m.accent}, ${m.accent}dd)`
                        : 'linear-gradient(135deg, #f8fafc, #e2e8f0)',
                      boxShadow: active ? `0 8px 28px ${m.accent}80` : '0 2px 8px rgba(0,0,0,0.06)',
                    }}
                  >
                    <div className="flex items-start gap-3">
                      <span className="text-3xl drop-shadow">{m.icon}</span>
                      <div>
                        <p className={`text-sm font-black ${active ? 'text-white' : 'text-slate-800'}`}>{m.title}</p>
                        <p className={`text-[11px] leading-snug ${active ? 'text-white/90' : 'text-slate-500'}`}>{m.desc}</p>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1.5 rounded-full text-[11px] font-black shrink-0 ${active ? 'bg-white text-slate-900' : 'bg-slate-900 text-white'}`}
                      style={{ boxShadow: active ? `0 0 12px ${m.accent}` : 'none' }}
                    >
                      {count} ovoz
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white/95 backdrop-blur-xl rounded-3xl p-5 shadow-2xl vik-pop space-y-3">
            <h2 className="text-xs font-black uppercase tracking-widest text-purple-600 flex items-center gap-1.5">
              <Users size={14} /> Arenada ({joinedCount})
            </h2>
            <div className="flex flex-wrap gap-2">
              {(arena.lobby_players || []).map((p) => (
                <span
                  key={p.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold text-white vik-pop"
                  style={{
                    background: p.ready
                      ? 'linear-gradient(135deg, #10b981, #059669)'
                      : 'linear-gradient(135deg, #8b5cf6, #ec4899)',
                    boxShadow: p.ready
                      ? '0 4px 12px rgba(16,185,129,0.45)'
                      : '0 4px 12px rgba(139,92,246,0.4)',
                  }}
                >
                  <span className="text-base">{p.avatar}</span>
                  <span>{p.name}</span>
                  {p.ready && <span>✅</span>}
                </span>
              ))}
            </div>

            <button
              type="button"
              disabled={joinedCount < 2}
              onClick={() => updateLobbyChoice(avatar, vote, !ready)}
              className={`w-full py-3.5 rounded-2xl font-black text-sm transition-all shadow-lg ${
                joinedCount < 2
                  ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                  : ready
                  ? 'bg-emerald-500 text-white hover:scale-[1.01]'
                  : 'text-white hover:scale-[1.02] vik-glow'
              }`}
              style={
                joinedCount >= 2 && !ready
                  ? { background: 'linear-gradient(135deg, #8b5cf6, #ec4899)' }
                  : undefined
              }
            >
              {joinedCount < 2
                ? "Kamida 2 kishi bo'lganda «Hozir boshlash» ochiladi"
                : ready
                ? `✅ Tayyorman (${readyCount}/${joinedCount}) — bekor qilish`
                : `🚀 Hozir boshlash (${readyCount}/${joinedCount} tayyor)`}
            </button>
          </div>
        </div>
      </Screen>
    );
  }

  /* ===================== ACTION ===================== */
  if (stage === 'action' && actionData) {
    return (
      <Screen muted={muted} toggleMute={toggleMute} className="min-h-screen flex items-center justify-center p-4"
        style={{ background: actionData.action_required === 'chest'
          ? 'linear-gradient(135deg, #78350f 0%, #b45309 40%, #f59e0b 100%)'
          : 'linear-gradient(135deg, #064e3b 0%, #065f46 40%, #10b981 100%)' }}>
        <div className="bg-white/95 backdrop-blur-xl rounded-3xl p-6 max-w-md w-full text-center vik-pop shadow-2xl">
          {actionData.action_required === 'chest' ? (
            <>
              <div className="text-6xl mb-3 vik-bounce">🪙</div>
              <h2 className="text-2xl font-black vik-rainbow-text mb-1">Sandiq tanlang!</h2>
              <p className="text-xs text-slate-500 mb-5 font-semibold">
                Ichida <b className="text-amber-600">oltin</b>, <b className="text-purple-600">×1.5</b> yoki <b className="text-red-600">o'g'irlash</b>!
              </p>
              <div className="grid grid-cols-3 gap-3">
                {[0, 1, 2].map((i) => (
                  <button
                    key={i}
                    disabled={busy}
                    onClick={() => handleAction(i)}
                    className="relative p-4 rounded-2xl font-black shadow-xl transition-all hover:scale-110 active:scale-90 vik-shine-overlay overflow-hidden"
                    style={{ background: 'linear-gradient(180deg, #fde047, #f59e0b, #d97706)', color: '#451a03' }}
                  >
                    <div className="text-5xl mb-1 vik-float" style={{ animationDelay: `${i * 0.2}s` }}>🧰</div>
                    <div className="text-xs">{i + 1}-sandiq</div>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500 flex items-center justify-center mb-3 vik-glow">
                <Swords size={36} className="text-white" />
              </div>
              <h2 className="text-2xl font-black text-emerald-700 mb-1">Kiber-Hujum! 💻</h2>
              <p className="text-xs text-slate-500 mb-4 font-semibold">
                Nishon tanlang — <b>22%</b> ballini tortib oling
              </p>
              <div className="space-y-2 text-left">
                {(actionData.targets || []).map((t) => (
                  <button
                    key={t.id}
                    disabled={busy}
                    onClick={() => handleAction(t.id)}
                    className="w-full p-3 rounded-xl text-white hover:scale-[1.02] transition flex items-center justify-between font-bold text-sm shadow-md"
                    style={{ background: 'linear-gradient(135deg, #0f172a, #1e293b)' }}
                  >
                    <span className="flex items-center gap-2">
                      <span className="text-xl">{t.avatar}</span>
                      <span>{t.name}</span>
                    </span>
                    <span className="text-emerald-400 flex items-center gap-1">
                      {t.score} <Zap size={14} /> Hack
                    </span>
                  </button>
                ))}
                <button
                  disabled={busy}
                  onClick={() => handleAction('safe')}
                  className="w-full p-3 rounded-xl text-white font-black text-sm shadow-md hover:scale-[1.02] transition"
                  style={{ background: 'linear-gradient(135deg, #06b6d4, #0ea5e9)' }}
                >
                  🛡️ Xavfsiz server (+80 ball)
                </button>
              </div>
            </>
          )}
        </div>
      </Screen>
    );
  }

  /* ===================== FEEDBACK ===================== */
  if (stage === 'feedback' && feedback) {
    const correct = feedback.is_correct;
    return (
      <Screen muted={muted} toggleMute={toggleMute} className="min-h-screen flex items-center justify-center p-4"
        style={{ background: correct
          ? 'linear-gradient(135deg, #064e3b 0%, #059669 50%, #10b981 100%)'
          : 'linear-gradient(135deg, #7f1d1d 0%, #b91c1c 50%, #ef4444 100%)' }}>
        {correct && <Confetti count={40} />}
        <div className={`bg-white/95 backdrop-blur-xl rounded-3xl p-6 max-w-md w-full text-center shadow-2xl ${correct ? 'vik-pop' : 'vik-shake'}`}>
          <div className="text-7xl mb-3" style={{ animation: correct ? 'vik-bounce 1s ease-in-out infinite' : 'vik-wiggle 0.6s ease-in-out' }}>
            {correct ? '🎉' : '❌'}
          </div>
          <h2 className="text-2xl font-black mb-1" style={{ color: correct ? '#059669' : '#dc2626' }}>
            {feedback.customMessage || (correct ? "To'g'ri javob!" : "Noto'g'ri!")}
          </h2>
          <div className="my-4">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Jami ball</div>
            <div className="text-5xl font-black vik-rainbow-text">{feedback.score}</div>
          </div>
          <div className="bg-gradient-to-br from-sky-50 to-purple-50 border-2 border-sky-100 rounded-2xl p-3 text-left">
            <div className="text-[10px] font-black text-sky-600 uppercase mb-1 flex items-center gap-1">
              <Sparkles size={11} /> Izoh
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">{feedback.explain}</p>
          </div>
          <button
            onClick={goNextQuestion}
            className="mt-5 w-full py-3.5 rounded-2xl text-white font-black text-base shadow-xl transition-all hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-2"
            style={{ background: 'linear-gradient(135deg, #8b5cf6, #ec4899)', boxShadow: '0 8px 28px rgba(236,72,153,0.5)' }}
          >
            {feedback.finished ? <><Trophy size={18} /> Natijalar</> : <>Keyingi savol <ChevronRight size={18} /></>}
          </button>
        </div>
      </Screen>
    );
  }

  /* ===================== PODIUM ===================== */
  if (stage === 'podium' && arena) {
    const lb = arena.leaderboard || [];
    const medals = ['🥇', '🥈', '🥉'];
    const podiumOrder = [1, 0, 2];
    const podiumHeights = ['h-32', 'h-44', 'h-24'];
    const podiumBgs = [
      'linear-gradient(180deg, #cbd5e1, #94a3b8)',
      'linear-gradient(180deg, #fde047, #f59e0b)',
      'linear-gradient(180deg, #fdba74, #ea580c)',
    ];

    return (
      <Screen muted={muted} toggleMute={toggleMute} className="min-h-screen pb-10 overflow-hidden" style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #4c1d95 100%)' }}>
        <Confetti count={70} />
        <div className="max-w-md mx-auto px-4 pt-14 space-y-4 relative z-10">
          <div className="text-center vik-crown-pop mb-2">
            <Crown size={56} className="mx-auto text-yellow-400 drop-shadow-[0_0_20px_rgba(251,191,36,0.9)]" />
            <h1 className="text-3xl font-black vik-rainbow-text mt-2">Viktorina Yakuni!</h1>
            <p className="text-xs text-purple-200 font-bold mt-1">{arena.mode_label}</p>
          </div>

          {lb.length > 0 && (
            <div className="grid grid-cols-3 gap-2 items-end mb-2">
              {podiumOrder.map((pos, idx) => {
                const p = lb[pos];
                if (!p) return <div key={pos} />;
                const hClass = podiumHeights[idx];
                return (
                  <div key={p.id} className="vik-rise flex flex-col items-center" style={{ animationDelay: `${idx * 0.15}s` }}>
                    <div className="text-3xl mb-1" style={{ animation: pos === 0 ? 'vik-bounce 1.4s ease-in-out infinite' : 'none' }}>
                      {p.avatar}
                    </div>
                    <div className="text-[11px] font-black text-white text-center truncate w-full px-1 drop-shadow">{p.name}</div>
                    <div className="text-xs font-black text-yellow-300 mb-1">{p.score}</div>
                    <div className={`w-full ${hClass} rounded-t-2xl flex flex-col items-center justify-start pt-2 relative`}
                      style={{ background: podiumBgs[idx], boxShadow: `0 0 30px ${pos === 0 ? '#f59e0b' : pos === 1 ? '#94a3b8' : '#ea580c'}70` }}>
                      <div className="text-3xl">{medals[pos]}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="bg-white/95 backdrop-blur-xl rounded-3xl p-4 space-y-2 shadow-2xl vik-pop">
            <h2 className="text-xs font-black uppercase tracking-widest text-purple-600 mb-2 flex items-center gap-1.5">
              <TrendingUp size={14} /> Barcha o'rinlar
            </h2>
            {lb.map((p, idx) => (
              <div key={p.id} className="flex items-center justify-between p-2.5 rounded-xl bg-gradient-to-r from-slate-50 to-purple-50 border border-purple-100">
                <div className="flex items-center gap-2.5">
                  <span className="w-7 text-center font-black text-lg">{medals[idx] || `${idx + 1}.`}</span>
                  <span className="text-2xl">{p.avatar}</span>
                  <div>
                    <p className="text-sm font-black text-slate-800">{p.name}</p>
                    <p className="text-[10px] text-slate-400 font-semibold">
                      {p.correctCount}/{arena.total_questions} to'g'ri · {p.finished ? '✅' : `${p.qIndex}-savolda`}
                    </p>
                  </div>
                </div>
                <span className="font-black text-purple-700">{p.score}</span>
              </div>
            ))}
          </div>

          <button
            onClick={startNewGame}
            className="w-full py-4 rounded-2xl text-white font-black text-base shadow-xl transition-all hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-2 vik-glow"
            style={{
              background: 'linear-gradient(135deg, #8b5cf6, #ec4899)',
              boxShadow: '0 8px 28px rgba(236,72,153,0.6)',
            }}
          >
            <Sparkles size={18} /> Yangi o'yin boshlash
          </button>
        </div>
      </Screen>
    );
  }

  /* ===================== PLAYING ===================== */
  const q = arena?.question;
  if (!q) {
    return (
      <Screen muted={muted} toggleMute={toggleMute} className="min-h-screen flex items-center justify-center p-6" style={{ background: 'linear-gradient(135deg, #1e1b4b, #4c1d95)' }}>
        <div className="relative w-20 h-20">
          <div className="absolute inset-0 border-4 border-white/20 rounded-full" />
          <div className="absolute inset-0 border-4 border-transparent border-t-pink-400 border-r-yellow-400 rounded-full animate-spin" />
        </div>
      </Screen>
    );
  }

  const labels = ['A', 'B', 'C', 'D'];
  const watermark = `${arena.me?.name || '9-A'} • ${new Date().toLocaleTimeString('uz-UZ')}`;
  const maxSec = arena.per_question_sec || 30;
  const timerPct = Math.max(0, qTimeLeft / maxSec);
  const circumference = 2 * Math.PI * 16;
  const urgent = qTimeLeft <= 7;

  return (
    <Screen muted={muted} toggleMute={toggleMute} className="min-h-screen pb-8" style={{ background: 'linear-gradient(180deg, #0f172a 0%, #1e1b4b 100%)', WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}>
      <div className="max-w-md mx-auto px-4 pt-14 space-y-3">
        <div className="rounded-2xl p-3 shadow-2xl relative overflow-hidden" style={{ background: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)' }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-11 h-11 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center text-2xl">
                {arena.me?.avatar || '🐺'}
              </div>
              <div>
                <div className="text-white font-black text-sm flex items-center gap-1">
                  <Star size={12} className="text-yellow-300" /> {arena.me?.score || 0}
                </div>
                <div className="text-[10px] text-white/80 font-bold">
                  {q.index + 1}/{arena.total_questions} · {arena.mode_label}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {(arena.me?.streak || 0) >= 2 && (
                <div className="flex items-center gap-0.5 px-2 py-1 rounded-lg bg-orange-500 shadow-lg" style={{ boxShadow: '0 0 16px rgba(249,115,22,0.8)' }}>
                  <Flame size={14} className="text-white vik-wiggle" />
                  <span className="text-xs font-black text-white">{arena.me.streak}x</span>
                </div>
              )}
              <div className="relative w-14 h-14">
                <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                  <circle cx="18" cy="18" r="16" fill="rgba(0,0,0,0.3)" stroke="none" />
                  <circle cx="18" cy="18" r="16" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="3" />
                  <circle
                    cx="18" cy="18" r="16" fill="none"
                    stroke={urgent ? '#fca5a5' : '#67e8f9'}
                    strokeWidth="3.5" strokeLinecap="round"
                    strokeDasharray={`${timerPct * circumference} ${circumference}`}
                    style={{ transition: 'stroke-dasharray 1s linear', filter: `drop-shadow(0 0 6px ${urgent ? '#fca5a5' : '#67e8f9'})` }}
                  />
                </svg>
                <div className={`absolute inset-0 flex items-center justify-center text-base font-black ${urgent ? 'text-red-200' : 'text-white'}`} style={{ animation: urgent ? 'vik-wiggle 0.5s ease-in-out infinite' : 'none' }}>
                  {qTimeLeft}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-[10px] font-black px-2">
          <span className="text-purple-300 uppercase tracking-widest">{q.subject}</span>
          <span className="text-amber-300 flex items-center gap-1">
            <Sparkles size={11} /> Himoyalangan
          </span>
        </div>

        <div className="rounded-2xl p-3 shadow-2xl relative" style={{ background: 'linear-gradient(135deg, #ffffff, #f5f3ff)', boxShadow: '0 8px 32px rgba(139,92,246,0.3)' }}>
          <ProtectedCanvasText
            text={q.q}
            watermark={watermark}
            fontSize={16}
            fontWeight="700"
            color="#0f172a"
            bgColor="#ffffff"
            drawNoise
          />
        </div>

        <div className="space-y-2.5">
          {q.options.map((opt, idx) => {
            const gradientSets = [
              'linear-gradient(135deg, #8b5cf6, #a855f7)',
              'linear-gradient(135deg, #ec4899, #f472b6)',
              'linear-gradient(135deg, #06b6d4, #22d3ee)',
              'linear-gradient(135deg, #f59e0b, #fbbf24)',
            ];
            return (
              <button
                key={idx}
                type="button"
                disabled={busy}
                onClick={() => sendAnswer(idx)}
                className="w-full text-left bg-white hover:bg-purple-50 active:scale-[0.98] rounded-2xl p-2.5 shadow-lg transition-all flex items-center gap-2.5 hover:shadow-xl hover:-translate-y-0.5"
                style={{ border: '2px solid transparent', backgroundImage: 'linear-gradient(white, white), ' + gradientSets[idx], backgroundOrigin: 'border-box', backgroundClip: 'padding-box, border-box' }}
              >
                <span
                  className="w-10 h-10 rounded-xl text-white font-black text-lg flex items-center justify-center shrink-0 shadow-md"
                  style={{ background: gradientSets[idx] }}
                >
                  {labels[idx]}
                </span>
                <div className="flex-1 min-w-0">
                  <ProtectedCanvasText
                    text={opt}
                    fontSize={14}
                    fontWeight="600"
                    color="#1e293b"
                    bgColor="#ffffff"
                  />
                </div>
              </button>
            );
          })}
        </div>

        {(arena.events || []).length > 0 && (
          <div className="rounded-xl p-2.5 text-[11px] space-y-1 font-semibold" style={{ background: 'linear-gradient(135deg, #1e293b, #334155)', color: '#67e8f9' }}>
            {arena.events.slice(-2).map((ev, idx) => (
              <div key={idx} className="truncate flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" style={{ boxShadow: '0 0 6px #22d3ee' }} />
                <span className="truncate">{ev}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Screen>
  );
}
