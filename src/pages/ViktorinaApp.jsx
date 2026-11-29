import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Clock,
  Flame,
  Lock,
  ShieldAlert,
  Sparkles,
  Swords,
  Trophy,
  Users,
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
    id: 'gold',
    icon: '🪙',
    title: 'Oltin Xazina',
    desc: "To'g'ri javobdan keyin 3 ta sandiqdan birini oching: oltin, ×1.5 yoki o'g'irlash!",
    color: 'from-amber-400 to-orange-500',
  },
  {
    id: 'hack',
    icon: '💻',
    title: 'Kiber-Hujum',
    desc: "Sinfdoshingiz ballining 22% ini Hack qilib tortib oling yoki xavfsiz ball yig'ing!",
    color: 'from-emerald-400 to-cyan-600',
  },
  {
    id: 'blizzard',
    icon: '❄️',
    title: "Qor Bo'roni",
    desc: "Ketma-ket to'g'ri javoblar (🔥 Combo ×2.25) va tezkorlik poygasi!",
    color: 'from-sky-400 to-indigo-600',
  },
];

function ProtectedCanvasText({
  text,
  watermark = '',
  fontSize = 15,
  fontWeight = '600',
  color = '#0f172a',
  bgColor = '#ffffff',
  drawNoise = false,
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
      if (ctx.measureText(test).width <= maxW) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = w;
      }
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
    lines.forEach((line, idx) => {
      ctx.fillText(line, padX, padY + idx * lineHeight);
    });
  }, [text, watermark, fontSize, fontWeight, color, bgColor, drawNoise]);

  return (
    <div ref={wrapRef} className="w-full select-none pointer-events-none">
      <canvas ref={canvasRef} className="block rounded-lg" />
    </div>
  );
}

export default function ViktorinaApp() {
  usePageTitle('⚡ Viktorina Arena');

  const [initData, setInitData] = useState('');
  const [roomId, setRoomId] = useState('');
  const [arena, setArena] = useState(null);
  const [stage, setStage] = useState('loading'); // loading | outside | lobby | playing | action | feedback | podium | violation
  const [avatar, setAvatar] = useState('🐺');
  const [vote, setVote] = useState('gold');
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

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  useEffect(() => {
    roomRef.current = roomId;
  }, [roomId]);

  const fetchState = useCallback(
    async (dataStr, rId) => {
      const res = await fetch(
        `${API_URL}/api/viktorina/state?room_id=${encodeURIComponent(rId || '')}`,
        { headers: { 'X-Telegram-Init-Data': dataStr } }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Xatolik');
      setArena(data);
      setRoomId(data.room_id);

      if (data.me?.violated) {
        setStage('violation');
        return data;
      }
      if (data.me?.finished && stageRef.current !== 'action' && stageRef.current !== 'feedback') {
        setStage('podium');
        return data;
      }
      if (data.status === 'lobby') {
        setStage('lobby');
      } else if (
        data.status === 'playing' &&
        !['action', 'feedback', 'podium', 'violation'].includes(stageRef.current)
      ) {
        setStage('playing');
      }
      return data;
    },
    []
  );

  // Boshlash va Lobbyga qo'shilish
  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    if (!tg || !tg.initData) {
      setStage('outside');
      return;
    }

    tg.ready();
    tg.expand();
    if (typeof tg.enableClosingConfirmation === 'function') {
      tg.enableClosingConfirmation();
    }
    setInitData(tg.initData);

    fetch(`${API_URL}/api/viktorina/join`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Telegram-Init-Data': tg.initData,
      },
      body: JSON.stringify({ room_id: '', avatar: '🐺', vote: 'gold' }),
    })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.detail || 'Xatolik');
        setRoomId(d.room_id);
        return fetchState(tg.initData, d.room_id);
      })
      .catch((err) => {
        setErrMsg(err.message || 'Kirib bo‘lmadi');
        setStage('outside');
      });
  }, [fetchState]);

  // Lobby va Podium holatini jonli yangilash
  useEffect(() => {
    if (!initData || !roomId) return;
    if (stage !== 'lobby' && stage !== 'podium') return;

    const ms = stage === 'lobby' ? 1200 : 3000;
    const id = setInterval(() => {
      fetchState(initData, roomId).catch(() => {});
    }, ms);
    return () => clearInterval(id);
  }, [initData, roomId, stage, fetchState]);

  // Anti-cheat nazorati (playing, action, feedback paytida)
  const triggerViolation = useCallback(
    async (reason) => {
      if (!['playing', 'action', 'feedback'].includes(stageRef.current)) return;
      stageRef.current = 'violation';
      setStage('violation');
      setViolationReason(reason);
      try {
        await fetch(`${API_URL}/api/viktorina/violation`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Telegram-Init-Data': initData,
          },
          body: JSON.stringify({ room_id: roomRef.current, reason }),
        });
      } catch {
        // ignore
      }
    },
    [initData]
  );

  useEffect(() => {
    if (!['playing', 'action', 'feedback'].includes(stage)) return;
    baseSizeRef.current = { w: window.innerWidth, h: window.innerHeight };

    const block = (e) => {
      e.preventDefault();
      e.stopPropagation();
      return false;
    };
    const onVis = () => {
      if (document.hidden) triggerViolation("Ilovadan chiqish aniqlandi");
    };
    const onBlur = () => {
      triggerViolation("Ekran fokusi yo'qoldi (boshqa ilova / AI ochildi)");
    };
    const onKey = (e) => {
      const k = (e.key || '').toLowerCase();
      if (k === 'printscreen') {
        e.preventDefault();
        triggerViolation('Skrinshot tugmasi bosildi');
      } else if (
        k === 'f12' ||
        ((e.ctrlKey || e.metaKey) && ['c', 'x', 'v', 'u', 's', 'a'].includes(k))
      ) {
        e.preventDefault();
      }
    };
    const onResize = () => {
      const wr = window.innerWidth / Math.max(baseSizeRef.current.w, 1);
      const hr = window.innerHeight / Math.max(baseSizeRef.current.h, 1);
      if (wr < 0.78 || hr < 0.62) {
        triggerViolation("Ekran bo'lish (Split-screen) aniqlandi");
      }
    };

    const tg = window.Telegram?.WebApp;
    const onDeact = () => triggerViolation("Telegram oynasi faolsizlantirildi");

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

  const sendAnswer = useCallback(
    async (chosenIdx) => {
      if (busy || !arena?.question) return;
      setBusy(true);
      const elapsed = (Date.now() - qStartRef.current) / 1000;
      try {
        const res = await fetch(`${API_URL}/api/viktorina/answer`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Telegram-Init-Data': initData,
          },
          body: JSON.stringify({
            room_id: roomId,
            q_index: arena.question.index,
            chosen: chosenIdx,
            elapsed_sec: elapsed,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Xato');

        if (data.action_required) {
          setActionData(data);
          setStage('action');
        } else {
          setFeedback(data);
          setStage('feedback');
        }
      } catch (err) {
        setErrMsg(err.message || 'Xatolik');
      } finally {
        setBusy(false);
      }
    },
    [busy, arena, initData, roomId]
  );

  // Savol taymeri (30 soniya)
  useEffect(() => {
    if (stage !== 'playing' || !arena?.question) return;
    qStartRef.current = Date.now();
    setQTimeLeft(arena.per_question_sec || 30);
  }, [stage, arena?.question?.index, arena?.per_question_sec]);

  useEffect(() => {
    if (stage !== 'playing' || !arena?.question || busy) return;
    if (qTimeLeft <= 0) {
      sendAnswer(-1);
      return;
    }
    const t = setTimeout(() => setQTimeLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [stage, qTimeLeft, arena?.question, busy, sendAnswer]);

  const updateLobbyChoice = async (nextAvatar, nextVote) => {
    setAvatar(nextAvatar);
    setVote(nextVote);
    try {
      await fetch(`${API_URL}/api/viktorina/join`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Telegram-Init-Data': initData,
        },
        body: JSON.stringify({ room_id: roomId, avatar: nextAvatar, vote: nextVote }),
      });
      await fetchState(initData, roomId);
    } catch {
      // ignore
    }
  };

  const handleAction = async (choice) => {
    if (busy || !actionData) return;
    setBusy(true);
    try {
      const res = await fetch(`${API_URL}/api/viktorina/action`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Telegram-Init-Data': initData,
        },
        body: JSON.stringify({
          room_id: roomId,
          action_type: actionData.action_required,
          choice: String(choice),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Xato');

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
    } catch (err) {
      setErrMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const goNextQuestion = async () => {
    const nextState = await fetchState(initData, roomId);
    setFeedback(null);
    if (nextState.me?.finished) {
      setStage('podium');
    } else {
      setStage('playing');
    }
  };

  // ============================================================
  // EKRANLAR
  // ============================================================
  if (stage === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-sky-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-bold text-slate-600">⚡ Viktorina Arenaga kirilmoqda...</p>
        </div>
      </div>
    );
  }

  if (stage === 'outside') {
    return (
      <div className="min-h-screen flex items-center justify-center p-5">
        <div className="frost-card rounded-2xl p-6 max-w-sm text-center">
          <Lock size={40} className="mx-auto text-sky-600 mb-3" />
          <h1 className="text-lg font-bold text-slate-800 mb-2">
            Viktorina Arena
          </h1>
          <p className="text-sm text-slate-600">
            {errMsg || "Guruhdagi «⚡ Viktorina» tugmasi orqali Telegram ichidan kiring."}
          </p>
        </div>
      </div>
    );
  }

  if (stage === 'violation') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-red-950 to-slate-950 text-white flex items-center justify-center p-5 select-none">
        <div className="bg-red-900/40 border border-red-400/40 rounded-2xl p-6 max-w-sm w-full text-center anim-pop">
          <ShieldAlert size={48} className="mx-auto text-red-400 mb-3" />
          <h1 className="text-xl font-extrabold mb-2">🚨 Nazorat buzildi!</h1>
          <p className="text-sm text-red-100 mb-3">{violationReason}</p>
          <p className="text-xs text-red-200/80">
            Ballingiz 0 ga tushirildi va 10 daqiqalik cheklov qo'yildi.
          </p>
        </div>
      </div>
    );
  }

  // 30 SONIYA KUTISH XONASI (LOBBY)
  if (stage === 'lobby' && arena) {
    return (
      <div className="min-h-screen p-4 pb-10">
        <div className="max-w-md mx-auto space-y-4">
          <div className="winter-aurora rounded-2xl p-5 text-white shadow-xl text-center">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-white/15 px-3 py-1 rounded-full mb-2">
              <Clock size={14} /> Boshlanishiga:
            </span>
            <div className="text-5xl font-black tracking-tight">
              {arena.wait_seconds_left}s
            </div>
            <p className="text-xs text-sky-100 mt-1">
              Personajingizni tanlang va o'yin rejimiga ovoz bering!
            </p>
          </div>

          {/* 8 ta Personaj */}
          <div className="frost-card rounded-2xl p-4">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
              1️⃣ Personajni tanlang
            </h2>
            <div className="grid grid-cols-4 gap-2">
              {CHARACTERS.map((c) => (
                <button
                  key={c.emoji}
                  type="button"
                  onClick={() => updateLobbyChoice(c.emoji, vote)}
                  className={`p-2.5 rounded-xl border text-center transition ${
                    avatar === c.emoji
                      ? 'bg-sky-100 border-sky-500 scale-105 shadow anim-pop'
                      : 'bg-white border-slate-200 hover:bg-sky-50'
                  }`}
                >
                  <div className="text-2xl">{c.emoji}</div>
                  <div className="text-[10px] font-bold text-slate-700 mt-0.5">{c.name}</div>
                </button>
              ))}
            </div>
          </div>

          {/* 3 ta Blooket O'yin rejimiga ovoz berish */}
          <div className="frost-card rounded-2xl p-4">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
              2️⃣ Qaysi o'yinni o'ynaymiz? (Ovoz bering)
            </h2>
            <div className="space-y-2">
              {GAME_MODES.map((m) => {
                const count = arena.votes?.[m.id] || 0;
                const active = vote === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => updateLobbyChoice(avatar, m.id)}
                    className={`w-full p-3 rounded-xl border text-left transition flex items-center justify-between gap-3 ${
                      active
                        ? 'bg-sky-50 border-sky-500 shadow-sm'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="text-2xl">{m.icon}</span>
                      <div>
                        <p className="text-sm font-bold text-slate-800">{m.title}</p>
                        <p className="text-[11px] text-slate-500 leading-snug">{m.desc}</p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-slate-900 text-white text-xs font-extrabold shrink-0">
                      {count} ovoz
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Xonadagi o'quvchilar */}
          <div className="frost-card rounded-2xl p-4">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
              <Users size={14} /> Arenadagi o'yinchilar ({arena.lobby_players?.length || 0})
            </h2>
            <div className="flex flex-wrap gap-2">
              {(arena.lobby_players || []).map((p) => (
                <span
                  key={p.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-sky-200 text-xs font-semibold text-slate-800 anim-pop"
                >
                  <span>{p.avatar}</span>
                  <span>{p.name}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // BLOOKET ACTION: OLTIN SANDIQ YOKI KIBER-HUJUM
  if (stage === 'action' && actionData) {
    return (
      <div className="min-h-screen winter-aurora flex items-center justify-center p-4 select-none">
        <div className="frost-card rounded-2xl p-6 max-w-md w-full text-center anim-pop">
          {actionData.action_required === 'chest' ? (
            <>
              <div className="text-4xl mb-2 animate-float-slow">🪙</div>
              <h2 className="text-xl font-extrabold text-slate-800 mb-1">
                To'g'ri javob! Sandiq tanlang!
              </h2>
              <p className="text-xs text-slate-500 mb-5">
                Sandiq ichida oltin, ×1.5 kuchaytirish yoki o'g'irlash yashiringan!
              </p>
              <div className="grid grid-cols-3 gap-3">
                {[0, 1, 2].map((i) => (
                  <button
                    key={i}
                    disabled={busy}
                    onClick={() => handleAction(i)}
                    className="p-4 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 font-extrabold shadow-lg hover:scale-105 active:scale-95 transition"
                  >
                    <div className="text-4xl mb-1">🧰</div>
                    <div className="text-xs">{i + 1}-sandiq</div>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <Swords size={40} className="mx-auto text-emerald-600 mb-2" />
              <h2 className="text-xl font-extrabold text-slate-800 mb-1">
                Kiber-Hujum! Nishonni tanlang 💻
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Sinfdoshingiz ballining 22% ini tortib oling:
              </p>
              <div className="space-y-2 text-left">
                {(actionData.targets || []).map((t) => (
                  <button
                    key={t.id}
                    disabled={busy}
                    onClick={() => handleAction(t.id)}
                    className="w-full p-3 rounded-xl bg-slate-900 text-emerald-400 hover:bg-slate-800 flex items-center justify-between font-bold text-sm transition"
                  >
                    <span>{t.avatar} {t.name}</span>
                    <span>{t.score} ball → Hack ⚡</span>
                  </button>
                ))}
                <button
                  disabled={busy}
                  onClick={() => handleAction('safe')}
                  className="w-full p-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 font-bold text-sm"
                >
                  🛡️ Xavfsiz server (+80 ball)
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // JAVOB NATIJASI (FEEDBACK)
  if (stage === 'feedback' && feedback) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 select-none">
        <div className="frost-card rounded-2xl p-6 max-w-md w-full text-center anim-pop">
          <div className="text-5xl mb-3">{feedback.is_correct ? '🎉' : '❌'}</div>
          <h2 className="text-xl font-extrabold text-slate-800">
            {feedback.customMessage || (feedback.is_correct ? "To'g'ri javob!" : "Noto'g'ri!")}
          </h2>
          <p className="text-2xl font-black text-sky-600 mt-2">
            Jami: {feedback.score} ball
          </p>
          <p className="text-xs text-slate-600 bg-sky-50 border border-sky-100 rounded-xl p-3 mt-4">
            💡 {feedback.explain}
          </p>
          <button
            onClick={goNextQuestion}
            className="mt-5 w-full py-3 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white font-bold text-sm shadow-lg"
          >
            {feedback.finished ? '🏆 Natijalar Podiumini ko‘rish' : 'Keyingi savol →'}
          </button>
        </div>
      </div>
    );
  }

  // YAKUNIY CHIROYLI PODIUM (GOLD / SILVER / BRONZE)
  if (stage === 'podium' && arena) {
    const lb = arena.leaderboard || [];
    const medals = ['🥇', '🥈', '🥉'];
    return (
      <div className="min-h-screen p-4 pb-10">
        <div className="max-w-md mx-auto space-y-4">
          <div className="winter-aurora rounded-2xl p-6 text-white text-center shadow-xl anim-pop">
            <Trophy size={42} className="mx-auto text-amber-300 mb-2 animate-float-slow" />
            <h1 className="text-2xl font-extrabold">Viktorina Yakuni!</h1>
            <p className="text-xs text-sky-100 mt-1">{arena.mode_label}</p>

            {lb.length > 0 && (
              <div className="grid grid-cols-3 gap-2 mt-5 items-end">
                {[1, 0, 2].map((pos) => {
                  const p = lb[pos];
                  if (!p) return <div key={pos} />;
                  const h = pos === 0 ? 'h-28 bg-amber-400/30 border-amber-300' : pos === 1 ? 'h-22 bg-white/20 border-white/40' : 'h-20 bg-orange-400/20 border-orange-300';
                  return (
                    <div key={p.id} className={`rounded-t-xl border p-2 flex flex-col justify-end ${h}`}>
                      <div className="text-2xl">{medals[pos]}</div>
                      <div className="text-xl">{p.avatar}</div>
                      <div className="text-[11px] font-bold truncate">{p.name}</div>
                      <div className="text-xs font-extrabold text-amber-200">{p.score}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="frost-card rounded-2xl p-4 space-y-2">
            <h2 className="text-xs font-extrabold uppercase text-slate-500">Barcha o'rinlar</h2>
            {lb.map((p, idx) => (
              <div
                key={p.id}
                className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-sky-100"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-6 text-center font-bold">
                    {medals[idx] || `${idx + 1}.`}
                  </span>
                  <span className="text-xl">{p.avatar}</span>
                  <div>
                    <p className="text-sm font-bold text-slate-800">{p.name}</p>
                    <p className="text-[11px] text-slate-400">
                      {p.correctCount}/{arena.total_questions} to'g'ri · {p.finished ? 'Tugatdi ✅' : `${p.qIndex}-savolda`}
                    </p>
                  </div>
                </div>
                <span className="font-extrabold text-sky-700">{p.score} ball</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // O'YIN JARAYONI (20 SAVOL · 30 SONIYA · CANVAS HIMOYASI)
  const q = arena?.question;
  if (!q) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="w-10 h-10 border-4 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const labels = ['A', 'B', 'C', 'D'];
  const watermark = `${arena.me?.name || '9-A'} • ${new Date().toLocaleTimeString('uz-UZ')}`;

  return (
    <div
      className="min-h-screen p-4 pb-8 select-none"
      style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
    >
      <div className="max-w-md mx-auto space-y-3.5">
        <div className="bg-slate-900 text-white rounded-2xl px-4 py-3 flex items-center justify-between shadow">
          <div className="flex items-center gap-2">
            <span className="text-xl">{arena.me?.avatar || '🐺'}</span>
            <div>
              <p className="text-xs font-extrabold">{arena.me?.score || 0} ball</p>
              <p className="text-[10px] text-sky-300">
                {q.index + 1}/{arena.total_questions} · {arena.mode_label}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(arena.me?.streak || 0) >= 2 && (
              <span className="inline-flex items-center gap-0.5 text-xs font-bold px-2 py-1 rounded-lg bg-orange-500/20 text-orange-300">
                <Flame size={13} /> {arena.me.streak}x
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1 text-sm font-extrabold px-2.5 py-1 rounded-lg ${
                qTimeLeft <= 7 ? 'bg-red-600 animate-pulse' : 'bg-sky-600'
              }`}
            >
              <Clock size={14} /> {qTimeLeft}s
            </span>
          </div>
        </div>

        <div className="text-[11px] font-bold text-sky-800 px-1 flex items-center justify-between">
          <span>{q.subject}</span>
          <span className="inline-flex items-center gap-1 text-amber-700">
            <Sparkles size={12} /> Chiqish taqiqlangan
          </span>
        </div>

        <div className="frost-card rounded-2xl p-3">
          <ProtectedCanvasText
            text={q.q}
            watermark={watermark}
            fontSize={16}
            fontWeight="700"
            color="#0f172a"
            bgColor="#f8fafc"
            drawNoise
          />
        </div>

        <div className="space-y-2.5">
          {q.options.map((opt, idx) => (
            <button
              key={idx}
              type="button"
              disabled={busy}
              onClick={() => sendAnswer(idx)}
              className="w-full text-left bg-white hover:bg-sky-50 active:scale-[0.99] border border-sky-200 rounded-2xl p-2 shadow-sm transition flex items-center gap-2"
            >
              <span className="w-8 h-8 rounded-xl bg-sky-100 text-sky-800 font-extrabold text-sm flex items-center justify-center shrink-0">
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
          ))}
        </div>

        {(arena.events || []).length > 0 && (
          <div className="bg-slate-900/90 text-sky-200 rounded-xl p-2.5 text-[11px] space-y-1">
            {arena.events.slice(-2).map((ev, idx) => (
              <div key={idx} className="truncate">{ev}</div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
