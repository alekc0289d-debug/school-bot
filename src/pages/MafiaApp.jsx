import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen, Bot, Copy, Crown, Eye, Ghost, HelpCircle, Lock, LogOut,
  Moon, Send, Share2, Skull, SlidersHorizontal, Sparkles, Sun, Trash2,
  Users, Volume2, VolumeX, X,
} from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');

const CHARACTERS = [
  { id: '🐺', name: "Oq Bo'ri", tag: 'Sardor', grad: 'from-slate-500 to-sky-700' },
  { id: '🦊', name: 'Qutb Tulkisi', tag: 'Ayyor', grad: 'from-orange-500 to-amber-600' },
  { id: '🦉', name: 'Tungi Boyqush', tag: 'Kuzatuvchi', grad: 'from-indigo-500 to-purple-700' },
  { id: '🐻‍❄️', name: 'Muz Ayiq', tag: 'Kuchli', grad: 'from-cyan-400 to-blue-600' },
  { id: '🦅', name: 'Burgut', tag: "O'tkir ko'z", grad: 'from-amber-500 to-yellow-600' },
  { id: '🐈‍⬛', name: 'Qora Pantera', tag: 'Sirli', grad: 'from-violet-600 to-fuchsia-700' },
  { id: '🦁', name: 'Sher', tag: 'Jasur', grad: 'from-yellow-500 to-red-600' },
  { id: '🎭', name: 'Niqobli', tag: 'Artist', grad: 'from-pink-500 to-rose-600' },
  { id: '🎩', name: 'Mister X', tag: 'Zodagon', grad: 'from-emerald-500 to-teal-700' },
  { id: '🧙‍♂️', name: 'Sehrgar', tag: 'Donishmand', grad: 'from-blue-500 to-indigo-700' },
];
const CHAR_MAP = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));

const CASE_ROLES = [
  { id: 'don', emoji: '🎩', title: 'Don', color: 'from-red-600 to-rose-800', desc: 'Mafiya sardori. Ilk tekshiruvda tinch ko‘rinadi.' },
  { id: 'mafia', emoji: '🕶️', title: 'Mafiya', color: 'from-red-500 to-slate-800', desc: 'Don bilan maxfiy tun chatida hujum qiladi.' },
  { id: 'komissar', emoji: '🕵️', title: 'Komissar', color: 'from-sky-500 to-blue-700', desc: 'Tunda tekshiradi yoki 1 marta maxsus o‘q otadi.' },
  { id: 'doktor', emoji: '🩺', title: 'Doktor', color: 'from-emerald-500 to-teal-700', desc: 'Tunda 1 kishini o‘limdan saqlab qoladi.' },
  { id: 'saboteur', emoji: '💃', title: "Chalg'ituvchi", color: 'from-pink-500 to-purple-700', desc: '1 kishini chalg‘itib qobiliyatini to‘xtatadi.' },
  { id: 'lookout', emoji: '👁️', title: 'Kuzatuvchi', color: 'from-cyan-500 to-teal-700', desc: 'Tunda 1 uyga kimlar kelganini ko‘radi!' },
  { id: 'avenger', emoji: '💣', title: 'Qasoskor', color: 'from-amber-500 to-orange-700', desc: 'Sudda osilsa, 1 kishini o‘zi bilan olib ketadi.' },
  { id: 'mayor', emoji: '🎖️', title: 'Mer', color: 'from-yellow-500 to-amber-700', desc: 'Kunduzgi sudda ovozi 2 ta ovozga (×2) teng!' },
  { id: 'maniak', emoji: '🎭', title: 'Maniak', color: 'from-purple-600 to-fuchsia-800', desc: 'Yolg‘iz ovchi — oxirigacha tirik qolsa yutadi.' },
  { id: 'town', emoji: '🧑‍🌾', title: 'Tinch aholi', color: 'from-sky-400 to-indigo-700', desc: 'Dalil va muhokama bilan mafiyani fosh etadi.' },
];
const CASE_ROLE_MAP = Object.fromEntries(CASE_ROLES.map((r) => [r.id, r]));

const FC_REACTIONS = [
  { emoji: '😂', label: 'Hahaha!' },
  { emoji: '🤝', label: 'Kelishdik!' },
  { emoji: '🔥', label: 'Olov!' },
  { emoji: '😎', label: "Zo'r!" },
  { emoji: '😱', label: 'Voy!' },
  { emoji: '🤫', label: 'Jim!' },
  { emoji: '👀', label: 'Shubha...' },
  { emoji: '💀', label: 'Tamom!' },
];

const QUICK_TAUNTS = [
  'Men tinchman! 😇',
  'Aniq Mafiya! 👉',
  'Ishonmanglar! 🚨',
  'Kelishdik! 🤝',
  'Dalilni o‘qing! 🔎',
];

function useMafiaKeyframes() {
  useEffect(() => {
    const id = 'mafia-cinema-keyframes';
    if (document.getElementById(id)) return;
    const style = document.createElement('style');
    style.id = id;
    style.textContent = `
      @keyframes mafiaSunRise { 0% { transform: translate(-50%, 60px) scale(0.7); opacity: 0; } 100% { transform: translate(-50%, 0) scale(1); opacity: 1; } }
      @keyframes mafiaMoonRise { 0% { transform: translate(-50%, 50px) rotate(-18deg); opacity: 0; } 100% { transform: translate(-50%, 0) rotate(0); opacity: 1; } }
      @keyframes mafiaSpinSlow { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      @keyframes mafiaTwinkle { 0%, 100% { opacity: 0.25; transform: scale(0.9); } 50% { opacity: 0.95; transform: scale(1.25); } }
      @keyframes mafiaReactFloat { 0% { transform: translateY(30px) scale(0.4) rotate(-12deg); opacity: 0; } 18% { transform: translateY(-20px) scale(1.2) rotate(8deg); opacity: 1; } 50% { transform: translateY(-130px) scale(1.05) rotate(-5deg); opacity: 1; } 100% { transform: translateY(-270px) scale(0.85) rotate(6deg); opacity: 0; } }
      @keyframes mafiaGunFlash { 0% { opacity: 0; } 15% { opacity: 0.85; } 35% { opacity: 0.15; } 50% { opacity: 0.65; } 100% { opacity: 0; } }
      @keyframes mafiaPop { 0% { transform: scale(0.82); opacity: 0; } 65% { transform: scale(1.04); } 100% { transform: scale(1); opacity: 1; } }
      @keyframes mafiaDrop { 0% { transform: translateY(-20px); opacity: 0; } 15% { opacity: 1; } 90% { opacity: 1; } 100% { transform: translateY(145px); opacity: 0; } }
      .mafia-sun-rise { animation: mafiaSunRise 1.4s cubic-bezier(0.22, 1, 0.36, 1) both; }
      .mafia-moon-rise { animation: mafiaMoonRise 1.4s cubic-bezier(0.22, 1, 0.36, 1) both; }
      .mafia-spin-slow { animation: mafiaSpinSlow 24s linear infinite; }
      .mafia-react-float { animation: mafiaReactFloat 2.6s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
      .mafia-gunflash { animation: mafiaGunFlash 0.9s ease-out forwards; }
      .mafia-pop { animation: mafiaPop 0.36s cubic-bezier(0.34, 1.56, 0.64, 1) both; }
    `;
    document.head.appendChild(style);
  }, []);
}

function useMafiaSound() {
  const [muted, setMuted] = useState(false);
  const ctxRef = useRef(null);

  const play = useCallback((kind) => {
    if (muted) return;
    try {
      if (!ctxRef.current) ctxRef.current = new (window.AudioContext || window.webkitAudioContext)();
      const ctx = ctxRef.current;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const tone = (freq, start, dur, vol = 0.08, wave = 'sine') => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, now + start);
        gain.gain.exponentialRampToValueAtTime(vol, now + start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + start);
        osc.stop(now + start + dur + 0.04);
      };
      if (kind === 'night') { tone(240, 0, 0.35, 0.08); tone(175, 0.2, 0.45, 0.08); }
      else if (kind === 'day') { tone(523, 0, 0.14); tone(659, 0.12, 0.16); tone(784, 0.24, 0.28); }
      else if (kind === 'win') { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.32)); }
      else if (kind === 'shot') { tone(140, 0, 0.12, 0.14, 'sawtooth'); tone(85, 0.04, 0.22, 0.12, 'square'); }
      else if (kind === 'case_open') { [587, 784, 988, 1175].forEach((f, i) => tone(f, i * 0.08, 0.25, 0.09)); }
      else if (kind === 'react') { tone(920, 0, 0.06, 0.05); tone(1280, 0.05, 0.08, 0.05); }
      else if (kind === 'tick') { tone(840, 0, 0.03, 0.03, 'square'); }
      else if (kind === 'click') { tone(700, 0, 0.05, 0.04, 'square'); }
    } catch { /* silent */ }
  }, [muted]);

  return { muted, toggle: () => setMuted((m) => !m), play };
}

function SkyBackdrop({ status }) {
  const isNight = status === 'night' || status === 'role_reveal';
  const isDay = status === 'day_discuss' || status === 'day_vote';
  const stars = useMemo(
    () => Array.from({ length: 22 }, (_, i) => ({
      id: i, left: `${(i * 17 + 9) % 96}%`, top: `${(i * 11 + 5) % 45}%`,
      delay: `${(i % 5) * 0.6}s`, size: 2 + (i % 3),
    })),
    []
  );

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
      {isNight && (
        <>
          {stars.map((s) => (
            <span key={s.id} className="absolute rounded-full bg-sky-100" style={{ left: s.left, top: s.top, width: s.size, height: s.size, animation: `mafiaTwinkle 2.8s ease-in-out ${s.delay} infinite` }} />
          ))}
          <div className="absolute top-12 left-1/2 mafia-moon-rise">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-slate-100 via-sky-200 to-indigo-300 shadow-[0_0_60px_rgba(125,211,252,0.45)] relative">
              <div className="w-20 h-20 rounded-full bg-indigo-950/90 absolute -top-2 -right-3" />
            </div>
          </div>
        </>
      )}

      {isDay && (
        <div className="absolute top-8 left-1/2 mafia-sun-rise">
          <div className="relative w-28 h-28 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-amber-300/25 blur-xl scale-150" />
            <div className="w-24 h-24 rounded-full border-2 border-dashed border-amber-200/40 mafia-spin-slow absolute" />
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-yellow-200 via-amber-400 to-orange-500 shadow-[0_0_55px_rgba(251,191,36,0.7)]" />
          </div>
        </div>
      )}

      <svg viewBox="0 0 1440 200" preserveAspectRatio="none" className="absolute bottom-0 left-0 w-full h-28 opacity-25">
        <path fill="#0f172a" d="M0,160 L180,60 L340,130 L520,35 L720,140 L920,45 L1120,135 L1300,55 L1440,120 L1440,200 L0,200 Z" />
      </svg>
    </div>
  );
}

function RoleCaseSpinner({ actualRoleId, roleInfo, play }) {
  const wrapRef = useRef(null);
  const [offsetX, setOffsetX] = useState(0);
  const [landed, setLanded] = useState(false);

  const strip = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 25; i++) {
      arr.push(i === 20 ? (CASE_ROLE_MAP[actualRoleId] || CASE_ROLES[9]) : CASE_ROLES[(i * 3 + Math.floor(Math.random() * 6)) % CASE_ROLES.length]);
    }
    return arr;
  }, [actualRoleId]);

  useEffect(() => {
    const w = wrapRef.current?.clientWidth || 320;
    const target = -(20 * 116 + 54 - w / 2);
    const t1 = requestAnimationFrame(() => setOffsetX(target));
    const timers = [180, 340, 520, 740, 1000, 1320, 1700, 2150, 2650].map((ms) => setTimeout(() => play('tick'), ms));
    const endTimer = setTimeout(() => { setLanded(true); play('case_open'); }, 3450);
    return () => { cancelAnimationFrame(t1); timers.forEach(clearTimeout); clearTimeout(endTimer); };
  }, [play]);

  return (
    <div className="bg-slate-900/90 backdrop-blur-xl border border-amber-400/40 rounded-3xl p-4 space-y-3 shadow-2xl mafia-pop">
      <div className="text-center">
        <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">
          🎰 {landed ? 'Sizning rolingiz tushdi!' : 'Keys aylanmoqda...'}
        </span>
      </div>
      <div ref={wrapRef} className="relative overflow-hidden rounded-2xl bg-slate-950/90 border border-white/10 py-3">
        <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-1 bg-amber-400 z-20 shadow-[0_0_16px_#fbbf24]" />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 text-amber-400 text-xs z-20 leading-none">▼</div>
        <div className="flex gap-2 px-1" style={{ transform: `translateX(${offsetX}px)`, transition: 'transform 3.4s cubic-bezier(0.08, 0.88, 0.16, 1)' }}>
          {strip.map((r, i) => (
            <div key={i} className={`w-[108px] h-24 shrink-0 rounded-2xl bg-gradient-to-br ${r.color} border ${landed && i === 20 ? 'border-amber-300 ring-2 ring-amber-300 scale-105' : 'border-white/20'} flex flex-col items-center justify-center text-center p-2`}>
              <div className="text-3xl">{r.emoji}</div>
              <div className="text-[11px] font-black text-white mt-1 leading-tight">{r.title}</div>
            </div>
          ))}
        </div>
      </div>
      {landed && roleInfo && (
        <div className="bg-white/10 rounded-2xl p-3 text-center mafia-pop">
          <p className="text-base font-black text-amber-200">{roleInfo.title}</p>
          <p className="text-xs text-slate-200 mt-1">{roleInfo.desc}</p>
        </div>
      )}
    </div>
  );
}

function IceCatchMiniGame({ play }) {
  const [score, setScore] = useState(0);
  const [items, setItems] = useState([]);

  useEffect(() => {
    const id = setInterval(() => {
      const sym = Math.random() < 0.2 ? '💎' : Math.random() < 0.35 ? '🌟' : '❄️';
      const pts = sym === '💎' ? 3 : sym === '🌟' ? 2 : 1;
      setItems((prev) => [...prev.slice(-7), { id: `${Date.now()}_${Math.random()}`, sym, pts, left: 10 + Math.floor(Math.random() * 78) }]);
    }, 850);
    return () => clearInterval(id);
  }, []);

  const catchItem = (it) => {
    play('react');
    setScore((s) => s + it.pts);
    setItems((prev) => prev.filter((x) => x.id !== it.id));
  };

  return (
    <div className="bg-slate-950/75 border border-sky-400/25 rounded-2xl p-3 space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-sky-300">❄️ Muz kristalini tuting (kutish o'yini)</span>
        <span className="font-black text-amber-300">{score} ochko</span>
      </div>
      <div className="relative h-32 rounded-xl bg-gradient-to-b from-indigo-950/70 to-slate-900/80 overflow-hidden border border-white/10">
        {items.map((it) => (
          <button key={it.id} type="button" onClick={() => catchItem(it)} className="absolute top-0 text-2xl p-1 active:scale-150 transition-transform" style={{ left: `${it.left}%`, animation: 'mafiaDrop 2.4s linear forwards' }}>
            {it.sym}
          </button>
        ))}
        <p className="absolute bottom-1.5 inset-x-0 text-center text-[10px] text-slate-400 pointer-events-none">
          Tushayotgan kristallarga bosing!
        </p>
      </div>
    </div>
  );
}

export default function MafiaApp() {
  usePageTitle('🕵️‍♂️ Qishki Mafia');
  useMafiaKeyframes();
  const { muted, toggle: toggleSound, play } = useMafiaSound();

  const [initData, setInitData] = useState('');
  const [stage, setStage] = useState('loading');
  const [roomId, setRoomId] = useState('');
  const [room, setRoom] = useState(null);
  const [errMsg, setErrMsg] = useState('');
  const [copiedNotice, setCopiedNotice] = useState('');
  const [rulesOpen, setRulesOpen] = useState(false);

  const [nick, setNick] = useState('');
  const [avatar, setAvatar] = useState('🐺');
  const [joinCode, setJoinCode] = useState('');

  const [peeking, setPeeking] = useState(false);
  const [selectedTargets, setSelectedTargets] = useState([]);
  const [komissarKind, setKomissarKind] = useState('check');
  const [chatText, setChatText] = useState('');
  const [chatChannel, setChatChannel] = useState('public');
  const [busy, setBusy] = useState(false);
  const [gunFlash, setGunFlash] = useState(false);
  const [phaseBanner, setPhaseBanner] = useState(null);
  const [floatingReacts, setFloatingReacts] = useState([]);

  const prevStatusRef = useRef('');
  const prevMorningRoundRef = useRef(0);
  const maxPhaseSecRef = useRef(35);
  const chatEndRef = useRef(null);
  const seenReactsRef = useRef(new Set());
  const roomRef = useRef('');
  const initRef = useRef('');

  useEffect(() => { roomRef.current = roomId; }, [roomId]);
  useEffect(() => { initRef.current = initData; }, [initData]);

  const apiCall = useCallback(async (path, method = 'GET', body = null, customInit = null) => {
    const hdrs = { 'X-Telegram-Init-Data': customInit || initData };
    if (body) hdrs['Content-Type'] = 'application/json';
    const res = await fetch(`${API_URL}${path}`, { method, headers: hdrs, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Xatolik');
    return data;
  }, [initData]);

  const spawnFloatingReaction = useCallback((rx) => {
    const left = 12 + Math.floor(Math.random() * 72);
    setFloatingReacts((prev) => [...prev.slice(-10), { ...rx, left }]);
    setTimeout(() => setFloatingReacts((prev) => prev.filter((x) => x.id !== rx.id)), 2600);
  }, []);

  const showPhaseSplash = useCallback((st, rnd) => {
    const map = {
      night: { icon: '🌙', title: `${rnd}-TUN TUSHDI`, sub: 'Shaharcha uxlamoqda...' },
      day_discuss: { icon: '☀️', title: `${rnd}-TONG OTDI`, sub: 'Quyosh chiqdi — muhokama!' },
      day_vote: { icon: '⚖️', title: 'SUD BOSHLANDI', sub: 'Gumondorga ovoz bering' },
      lynch_confirm: { icon: '🔨', title: 'YAKUNIY HUKM', sub: 'Osilsinmi yoki rahm qilinsinmi?' },
      avenger_shot: { icon: '💣', title: "QASOSKOR O'QI!", sub: 'Oxirgi zarba...' },
    };
    const info = map[st];
    if (!info) return;
    setPhaseBanner(info);
    setTimeout(() => setPhaseBanner(null), 1650);
  }, []);

  const fetchRoomState = useCallback(async (rid, customInit = null) => {
    const data = await apiCall(`/api/mafia/state?room_id=${encodeURIComponent(rid)}`, 'GET', null, customInit);
    setRoom(data);
    setRoomId(data.roomId);
    setStage('room');

    if (prevStatusRef.current !== data.status) {
      if (data.status === 'night') play('night');
      else if (data.status === 'day_discuss') play('day');
      else if (data.status === 'avenger_shot') play('shot');
      else if (data.status === 'finished') play('win');
      if (prevStatusRef.current) showPhaseSplash(data.status, data.round);
      setSelectedTargets([]);
      setKomissarKind('check');
      maxPhaseSecRef.current = Math.max(data.secondsLeft || 35, 10);
      prevStatusRef.current = data.status;
    }

    if (data.status === 'day_discuss' && data.lastMorning?.round && prevMorningRoundRef.current !== data.lastMorning.round) {
      prevMorningRoundRef.current = data.lastMorning.round;
      if ((data.lastMorning.killed || []).length > 0) {
        setGunFlash(true);
        play('shot');
        setTimeout(() => setGunFlash(false), 950);
      }
    }

    for (const rx of data.reactions || []) {
      if (!seenReactsRef.current.has(rx.id)) {
        seenReactsRef.current.add(rx.id);
        play('react');
        spawnFloatingReaction(rx);
      }
    }
    if (seenReactsRef.current.size > 100) {
      seenReactsRef.current = new Set((data.reactions || []).map((r) => r.id));
    }

    if (data.me && !data.me.alive && data.status !== 'finished') setChatChannel((c) => (c === 'public' ? 'ghost' : c));
    else if (data.status === 'night' && ['don', 'mafia'].includes(data.me?.role)) setChatChannel('mafia');
    else setChatChannel('public');
    return data;
  }, [apiCall, play, spawnFloatingReaction, showPhaseSplash]);

  useEffect(() => {
    const sendLeave = () => {
      if (!roomRef.current || !initRef.current) return;
      try {
        fetch(`${API_URL}/api/mafia/leave`, {
          method: 'POST', keepalive: true,
          headers: { 'Content-Type': 'application/json', 'X-Telegram-Init-Data': initRef.current },
          body: JSON.stringify({ room_id: roomRef.current }),
        });
      } catch { /* ignore */ }
    };
    window.addEventListener('pagehide', sendLeave);
    window.addEventListener('beforeunload', sendLeave);
    return () => { window.removeEventListener('pagehide', sendLeave); window.removeEventListener('beforeunload', sendLeave); };
  }, []);

  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    if (!tg || !tg.initData) { setStage('outside'); return; }
    tg.ready(); tg.expand();
    const u = tg.initDataUnsafe?.user;
    if (u?.first_name) setNick(u.first_name);
    setInitData(tg.initData);

    const params = new URLSearchParams(window.location.search);
    const paramRoom = (params.get('room') || '').trim();
    const paramGroup = (params.get('group') || '').trim();

    if (paramRoom || paramGroup) {
      apiCall('/api/mafia/join', 'POST', { room_id: paramRoom, group_chat_id: paramGroup, name: u?.first_name || '', avatar: '🐺' }, tg.initData)
        .then((res) => fetchRoomState(res.roomId, tg.initData))
        .catch((err) => { setErrMsg(err.message); setStage('entry'); });
    } else {
      setStage('entry');
    }
  }, [apiCall, fetchRoomState]);

  useEffect(() => {
    if (stage !== 'room' || !roomId || !initData) return;
    const id = setInterval(() => {
      fetchRoomState(roomId).catch((err) => {
        if (String(err.message).includes('yopilgan') || String(err.message).includes('topilmadi')) {
          setRoom(null); setRoomId(''); setStage('entry');
        }
      });
    }, 1500);
    return () => clearInterval(id);
  }, [stage, roomId, initData, fetchRoomState]);

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [room?.chat?.length, chatChannel]);

  const showToast = (msg) => { setCopiedNotice(msg); setTimeout(() => setCopiedNotice(''), 2400); };

  const handleLeaveRoom = async () => {
    play('click');
    const rid = roomId;
    setRoom(null); setRoomId(''); prevStatusRef.current = ''; setStage('entry');
    if (rid) apiCall('/api/mafia/leave', 'POST', { room_id: rid }).catch(() => {});
  };

  const handleCreateRoom = async () => {
    setErrMsg(''); setBusy(true);
    try { play('click'); const res = await apiCall('/api/mafia/create', 'POST', { name: nick, avatar }); await fetchRoomState(res.roomId); }
    catch (e) { setErrMsg(e.message); } finally { setBusy(false); }
  };

  const handleJoinRoom = async (e) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setErrMsg(''); setBusy(true);
    try { play('click'); const res = await apiCall('/api/mafia/join', 'POST', { room_id: joinCode.trim(), name: nick, avatar }); await fetchRoomState(res.roomId); }
    catch (e2) { setErrMsg(e2.message); } finally { setBusy(false); }
  };

  const shareInvite = () => {
    play('click');
    const botUser = room?.botUsername || import.meta.env.VITE_BOT_USERNAME || '';
    const inviteUrl = botUser ? `https://t.me/${botUser}?start=mafia_r${roomId}` : '';
    const shareText = `🕵️‍♂️❄️ Qishki Mafia o'yiniga qo'shiling!\n🔑 Xona kodi: ${roomId}\n(Ro'yxatdan o'tish shart emas!)`;
    const tg = window.Telegram?.WebApp;
    if (inviteUrl && tg?.openTelegramLink) {
      tg.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(inviteUrl)}&text=${encodeURIComponent(shareText)}`);
      return;
    }
    navigator.clipboard?.writeText(inviteUrl ? `${shareText}\n${inviteUrl}` : shareText).catch(() => {});
    showToast('Taklif havolasi nusxalandi!');
  };

  const sendReaction = async (rx) => {
    if (!roomId) return;
    play('react');
    try {
      const res = await apiCall('/api/mafia/react', 'POST', { room_id: roomId, emoji: rx.emoji, label: rx.label });
      if (res.reaction) { seenReactsRef.current.add(res.reaction.id); spawnFloatingReaction(res.reaction); }
    } catch { /* rate limit */ }
  };

  const sendChatText = async (txt, channel = chatChannel) => {
    if (!txt.trim()) return;
    try { await apiCall('/api/mafia/chat', 'POST', { room_id: roomId, channel, text: txt.trim() }); await fetchRoomState(roomId); }
    catch (err) { setErrMsg(err.message); }
  };

  const submitNightAction = async () => {
    if (selectedTargets.length === 0 || busy) return;
    setBusy(true);
    try {
      play(room?.me?.role === 'komissar' && komissarKind === 'shoot' ? 'shot' : 'click');
      await apiCall('/api/mafia/night-action', 'POST', {
        room_id: roomId, kind: room?.me?.role === 'komissar' ? komissarKind : 'action',
        target: selectedTargets[0], targets: selectedTargets,
      });
      await fetchRoomState(roomId);
    } catch (e) { setErrMsg(e.message); } finally { setBusy(false); }
  };

  const maxNightTargets = useMemo(() => {
    const ev = room?.event?.id;
    const role = room?.me?.role;
    if (role === 'doktor' && ev === 'full_moon') return 2;
    if (role === 'komissar' && komissarKind === 'check' && ev === 'aurora') return 2;
    return 1;
  }, [room?.event?.id, room?.me?.role, komissarKind]);

  const toggleNightTarget = (pid) => {
    play('click');
    setSelectedTargets((prev) => prev.includes(pid) ? prev.filter((x) => x !== pid) : (maxNightTargets === 1 ? [pid] : [...prev, pid].slice(-maxNightTargets)));
  };

  const rulesModal = rulesOpen && (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-sky-400/30 rounded-3xl p-5 max-w-md w-full max-h-[85vh] overflow-y-auto space-y-3 text-white mafia-pop">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black flex items-center gap-2"><BookOpen size={18} className="text-sky-400" /> Qoidalar va 10 ta Rol</h3>
          <button type="button" onClick={() => setRulesOpen(false)} className="p-1.5 rounded-xl bg-white/10"><X size={16} /></button>
        </div>
        <div className="space-y-2">
          {CASE_ROLES.map((r) => (
            <div key={r.id} className="p-2.5 rounded-xl bg-slate-800/80 border border-white/10 flex items-start gap-2.5 text-xs">
              <span className="text-2xl">{r.emoji}</span>
              <div><p className="font-extrabold text-sky-200">{r.title}</p><p className="text-slate-300 text-[11px]">{r.desc}</p></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  if (stage === 'loading') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-950 via-sky-950 to-indigo-950 text-white flex items-center justify-center p-6">
        <div className="text-center mafia-pop">
          <div className="w-16 h-16 border-4 border-sky-400/30 border-t-sky-400 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-sm font-extrabold text-sky-200">❄️ Qishki Mafia yuklanmoqda...</p>
        </div>
      </div>
    );
  }

  if (stage === 'outside') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-950 via-sky-950 to-indigo-950 text-white flex items-center justify-center p-5">
        <div className="bg-white/10 backdrop-blur-xl border border-sky-400/30 rounded-3xl p-7 max-w-sm text-center shadow-2xl">
          <Lock size={42} className="mx-auto text-sky-400 mb-3" />
          <h1 className="text-xl font-black mb-2">Qishki Mafia: Sirli Shaharcha</h1>
          <p className="text-sm text-sky-100/90">Botdagi <b>/mafia</b> buyrug'i orqali Telegram ichidan oching (ro'yxatdan o'tish shart emas!).</p>
        </div>
      </div>
    );
  }

  if (stage === 'entry') {
    const selectedChar = CHAR_MAP[avatar] || CHARACTERS[0];
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-950 via-sky-950 to-indigo-950 text-white p-4 pb-12 relative">
        <SkyBackdrop status="night" />
        {rulesModal}
        <div className="max-w-md mx-auto space-y-4 pt-2 relative z-10">
          <div className="relative overflow-hidden rounded-3xl p-6 border border-sky-400/30 bg-gradient-to-br from-sky-500/20 via-indigo-600/25 to-slate-900/70 backdrop-blur-xl text-center shadow-2xl mafia-pop">
            <button type="button" onClick={() => setRulesOpen(true)} className="absolute top-3 right-3 p-2 rounded-xl bg-white/10 hover:bg-white/20"><HelpCircle size={18} /></button>
            <div className={`w-20 h-20 mx-auto rounded-3xl bg-gradient-to-br ${selectedChar.grad} flex items-center justify-center text-5xl shadow-xl mb-3 animate-float-slow border border-white/30`}>{selectedChar.id}</div>
            <span className="inline-block text-[10px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full bg-sky-400/20 text-sky-200 border border-sky-300/30">❄️ Ro'yxatdan o'tishsiz · 10 ta rol</span>
            <h1 className="text-3xl font-black mt-2">Qishki Mafia</h1>
            <p className="text-xs text-sky-200/85 mt-1">Obraz: <b>{selectedChar.name}</b> ({selectedChar.tag})</p>
          </div>

          {errMsg && <div className="bg-red-950/80 border border-red-400/50 text-red-200 text-xs p-3 rounded-2xl font-semibold">⚠️ {errMsg}</div>}

          <div className="bg-white/[0.08] backdrop-blur-xl border border-white/15 rounded-3xl p-5 space-y-4 shadow-2xl">
            <div>
              <label className="block text-xs font-bold text-sky-200 mb-1.5">O'yindagi ismingiz</label>
              <input value={nick} onChange={(e) => setNick(e.target.value)} maxLength={24} placeholder="Ismingiz..." className="w-full px-4 py-3 rounded-2xl bg-slate-900/80 border border-sky-400/30 text-white text-sm font-semibold outline-none focus:border-sky-400" />
            </div>

            <div>
              <label className="block text-xs font-bold text-sky-200 mb-2">Personajingizni tanlang</label>
              <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                {CHARACTERS.map((c) => {
                  const active = avatar === c.id;
                  return (
                    <button key={c.id} type="button" onClick={() => { play('click'); setAvatar(c.id); }} className={`p-2.5 rounded-2xl border text-left flex items-center gap-2.5 transition ${active ? `bg-gradient-to-r ${c.grad} border-white/70 shadow-lg scale-[1.02]` : 'bg-slate-900/75 border-white/10'}`}>
                      <span className="text-2xl shrink-0">{c.id}</span>
                      <div className="min-w-0"><p className="text-xs font-extrabold text-white truncate">{c.name}</p><p className="text-[10px] text-white/75 truncate">{c.tag}</p></div>
                    </button>
                  );
                })}
              </div>
            </div>

            <button type="button" disabled={busy} onClick={handleCreateRoom} className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 font-black text-sm shadow-lg shadow-sky-500/30 hover:brightness-110 transition">
              🏠 Yangi xona ochish
            </button>

            <form onSubmit={handleJoinRoom} className="pt-3 border-t border-white/10 flex gap-2">
              <input value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} placeholder="Xona kodi (MF4821)" className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-white/15 text-white text-sm font-mono uppercase outline-none" />
              <button type="submit" disabled={busy || !joinCode.trim()} className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 font-extrabold text-sm disabled:opacity-40">Kirish</button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  if (!room) return null;
  const { status, me, players, secondsLeft, event, lastMorning, chat, privateLogs, storyText } = room;
  const isNight = status === 'night';
  const isDay = status === 'day_discuss' || status === 'day_vote';
  const isTrial = status === 'lynch_confirm' || status === 'avenger_shot';
  const isGhost = me && !me.alive && status !== 'finished';
  const alivePlayers = players.filter((p) => p.alive);
  const myRole = me?.role || '';
  const hasBots = players.some((p) => p.isBot);

  const bgGradient = isTrial ? 'from-red-950 via-slate-950 to-slate-950' : isNight ? 'from-slate-950 via-indigo-950 to-slate-950' : isDay ? 'from-sky-800 via-sky-950 to-slate-950' : 'from-sky-950 via-slate-900 to-slate-950';
  const timerPct = Math.max(0, Math.min(1, secondsLeft / Math.max(maxPhaseSecRef.current, 1)));
  const circ = 2 * Math.PI * 15;

  // Har bir o'yinchiga nechta gumon va ovoz tushganini hisoblash
  const suspectCounts = {};
  const voteCounts = {};
  players.forEach((p) => { if (p.suspectTarget) suspectCounts[p.suspectTarget] = (suspectCounts[p.suspectTarget] || 0) + 1; });
  Object.values(room.dayVotes || {}).forEach((tgt) => { if (tgt && tgt !== 'skip') voteCounts[tgt] = (voteCounts[tgt] || 0) + 1; });

  return (
    <div className={`min-h-screen pb-24 bg-gradient-to-b ${bgGradient} text-white transition-colors duration-700 relative overflow-x-hidden`}>
      <SkyBackdrop status={status} />
      {rulesModal}

      {phaseBanner && (
        <div className="pointer-events-none fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-6 mafia-pop">
          <div className="text-center"><div className="text-7xl mb-3 animate-bounce">{phaseBanner.icon}</div><h2 className="text-3xl font-black">{phaseBanner.title}</h2><p className="text-sm text-sky-200 mt-1 font-semibold">{phaseBanner.sub}</p></div>
        </div>
      )}

      {gunFlash && (
        <div className="pointer-events-none fixed inset-0 z-50 bg-red-500/40 flex items-center justify-center mafia-gunflash"><div className="text-7xl">💥🔫</div></div>
      )}

      <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
        {floatingReacts.map((rx) => (
          <div key={rx.id} className="absolute bottom-24 mafia-react-float flex flex-col items-center" style={{ left: `${rx.left}%` }}>
            <div className="text-5xl drop-shadow-[0_6px_16px_rgba(0,0,0,0.6)]">{rx.emoji}</div>
            <div className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-900/90 border border-white/25 text-[10px] font-black text-white whitespace-nowrap shadow-lg">
              {rx.avatar} {rx.name} {rx.label ? `· ${rx.label}` : ''}
            </div>
          </div>
        ))}
      </div>

      <div className="max-w-md mx-auto px-3.5 pt-3 space-y-3 relative z-10">
        {/* TOP BAR */}
        <div className="bg-slate-900/75 backdrop-blur-xl border border-white/15 rounded-2xl px-3 py-2.5 flex items-center justify-between shadow-lg">
          <div className="flex items-center gap-2">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${isNight ? 'bg-indigo-500/30' : 'bg-amber-500/25'}`}>
              {isNight ? <Moon size={18} className="text-indigo-200" /> : <Sun size={18} className="text-amber-300" />}
            </div>
            <div>
              <p className="text-xs font-black">
                {status === 'lobby' && `Lobby · ${roomId}`}
                {status === 'role_reveal' && '🎰 Rollar'}
                {status === 'night' && `🌙 ${room.round}-Tun`}
                {status === 'day_discuss' && `☀️ ${room.round}-Kun`}
                {status === 'day_vote' && `⚖️ ${room.round}-Ovoz`}
                {status === 'lynch_confirm' && '🔨 Hukm'}
                {status === 'avenger_shot' && '💣 Qasos'}
                {status === 'finished' && '🏆 Yakun'}
              </p>
              <p className="text-[10px] text-sky-300 font-semibold">Tirik: {alivePlayers.length}/{players.length} {isGhost && '· 👻 Arvoh'}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {secondsLeft > 0 && (
              <div className="relative w-10 h-10">
                <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                  <circle cx="18" cy="18" r="15" fill="rgba(0,0,0,0.35)" />
                  <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="3" />
                  <circle cx="18" cy="18" r="15" fill="none" stroke={secondsLeft <= 7 ? '#f87171' : '#38bdf8'} strokeWidth="3.2" strokeLinecap="round" strokeDasharray={`${timerPct * circ} ${circ}`} style={{ transition: 'stroke-dasharray 1s linear' }} />
                </svg>
                <div className={`absolute inset-0 flex items-center justify-center text-[11px] font-black ${secondsLeft <= 7 ? 'text-red-300 animate-pulse' : 'text-white'}`}>{secondsLeft}</div>
              </div>
            )}
            <button type="button" onClick={() => setRulesOpen(true)} className="p-2 rounded-xl bg-white/10 hover:bg-white/20" title="Qoidalar"><HelpCircle size={15} /></button>
            <button type="button" onClick={toggleSound} className="p-2 rounded-xl bg-white/10 hover:bg-white/20" title="Ovoz">{muted ? <VolumeX size={15} /> : <Volume2 size={15} />}</button>
            <button type="button" onClick={handleLeaveRoom} className="p-2 rounded-xl bg-red-500/20 hover:bg-red-500/40 text-red-200" title="Xonadan chiqish"><LogOut size={15} /></button>
          </div>
        </div>

        {/* BOSHLOVCHI HIKOYASI */}
        {storyText && (
          <div className="bg-sky-500/15 border border-sky-400/25 rounded-2xl px-3.5 py-2.5 text-xs font-bold text-sky-100 text-center shadow">
            🎙️ {storyText}
          </div>
        )}

        {copiedNotice && <div className="bg-emerald-500/25 border border-emerald-400/50 text-emerald-100 text-xs font-bold px-3 py-2 rounded-xl text-center mafia-pop">✅ {copiedNotice}</div>}
        {errMsg && <div className="bg-red-950/80 border border-red-400/50 text-red-200 text-xs p-2.5 rounded-xl">⚠️ {errMsg}</div>}

        {/* LOBBY */}
        {status === 'lobby' && (
          <div className="space-y-3 mafia-pop">
            <div className="rounded-3xl p-4 bg-gradient-to-br from-sky-500/25 via-blue-600/25 to-indigo-700/30 backdrop-blur-xl border border-sky-300/35 space-y-3 shadow-xl">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] text-sky-200 font-semibold">Xona kodi</p>
                  <p className="text-3xl font-black font-mono tracking-widest text-white">{roomId}</p>
                </div>
                <button type="button" onClick={() => { navigator.clipboard?.writeText(roomId).catch(() => {}); play('click'); showToast(`Kod nusxalandi: ${roomId}`); }} className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold inline-flex items-center gap-1.5">
                  <Copy size={14} /> Nusxalash
                </button>
              </div>
              <button type="button" onClick={shareInvite} className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-110 font-black text-sm shadow-lg flex items-center justify-center gap-2 transition">
                <Share2 size={16} /> Do'stlarga taklif yuborish (1 klikda kirish)
              </button>
            </div>

            <div className="bg-slate-900/75 backdrop-blur border border-white/10 rounded-2xl p-3">
              <p className="text-[11px] font-bold text-sky-200 mb-2">Personajingiz:</p>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {CHARACTERS.map((c) => (
                  <button key={c.id} type="button" onClick={() => { play('click'); apiCall('/api/mafia/join', 'POST', { room_id: roomId, avatar: c.id }).then(() => fetchRoomState(roomId)); }} className={`px-2.5 py-1.5 rounded-xl border shrink-0 flex items-center gap-1.5 text-xs font-bold ${me?.avatar === c.id ? `bg-gradient-to-r ${c.grad} border-white/60 shadow` : 'bg-slate-900/80 border-white/10'}`}>
                    <span>{c.id}</span><span className="text-[10px]">{c.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-slate-900/75 backdrop-blur border border-white/15 rounded-2xl p-4 space-y-2.5">
              <div className="flex justify-between items-center">
                <span className="text-xs font-extrabold text-sky-300 uppercase flex items-center gap-1.5"><Users size={14} /> O'yinchilar ({players.length}/16)</span>
                {me?.isHost && (
                  <div className="flex gap-1.5">
                    {players.length < 6 && (
                      <button type="button" onClick={() => apiCall('/api/mafia/bots/fill', 'POST', { room_id: roomId }).then(() => fetchRoomState(roomId))} className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-[10px] font-bold inline-flex items-center gap-1">
                        <Bot size={12} /> +AI Botlar
                      </button>
                    )}
                    {hasBots && (
                      <button type="button" onClick={() => apiCall('/api/mafia/bots/clear', 'POST', { room_id: roomId }).then(() => fetchRoomState(roomId))} className="px-2 py-1 rounded-lg bg-red-600/30 text-red-200 text-[10px] font-bold inline-flex items-center gap-1">
                        <Trash2 size={11} /> Botlarni olish
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {players.map((p) => {
                  const ch = CHAR_MAP[p.avatar] || CHARACTERS[0];
                  return (
                    <div key={p.id} className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-950/75 border border-white/10 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-8 h-8 rounded-xl bg-gradient-to-br ${ch.grad} flex items-center justify-center text-lg shrink-0`}>{p.avatar}</span>
                        <div className="min-w-0">
                          <p className="font-bold truncate flex items-center gap-1">
                            <span className="truncate">{p.name}</span>
                            {p.isHost && <Crown size={11} className="text-amber-400 shrink-0" />}
                          </p>
                          <p className="text-[10px] text-slate-400 truncate">{p.isBot ? '🤖 AI' : ch.name}</p>
                        </div>
                      </div>
                      <span>{p.ready ? '✅' : '⏳'}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {me?.isHost && (
              <div className="bg-slate-900/75 border border-white/10 rounded-2xl p-3.5 space-y-2 text-xs">
                <p className="font-bold text-sky-300 flex items-center gap-1.5"><SlidersHorizontal size={14} /> Sozlamalar</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => apiCall('/api/mafia/settings', 'POST', { room_id: roomId, ...(room.settings || {}), clues: !room.settings?.clues }).then(() => fetchRoomState(roomId))} className={`px-3 py-1.5 rounded-xl font-bold border ${room.settings?.clues ? 'bg-sky-500/30 border-sky-400' : 'bg-slate-800 border-slate-700 text-slate-400'}`}>
                    🔎 Dalillar: {room.settings?.clues ? 'Yoqilgan' : "O'chiq"}
                  </button>
                  <button type="button" onClick={() => apiCall('/api/mafia/settings', 'POST', { room_id: roomId, ...(room.settings || {}), events: !room.settings?.events }).then(() => fetchRoomState(roomId))} className={`px-3 py-1.5 rounded-xl font-bold border ${room.settings?.events ? 'bg-indigo-500/30 border-indigo-400' : 'bg-slate-800 border-slate-700 text-slate-400'}`}>
                    ❄️ Hodisalar: {room.settings?.events ? 'Yoqilgan' : "O'chiq"}
                  </button>
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <button type="button" onClick={() => apiCall('/api/mafia/join', 'POST', { room_id: roomId, ready: !me?.ready }).then(() => fetchRoomState(roomId))} className={`flex-1 py-3.5 rounded-2xl font-extrabold text-sm ${me?.ready ? 'bg-emerald-600 shadow-lg' : 'bg-slate-800 border border-white/15'}`}>
                {me?.ready ? '✅ Tayyorman' : 'Tayyor bo‘lish'}
              </button>
              {me?.isHost && (
                <button type="button" disabled={players.length < 4 || busy} onClick={() => apiCall('/api/mafia/start', 'POST', { room_id: roomId }).then(() => fetchRoomState(roomId)).catch((e) => setErrMsg(e.message))} className="flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 font-black text-sm disabled:opacity-40">
                  🚀 Boshlash ({players.length}/4+)
                </button>
              )}
            </div>
          </div>
        )}

        {status === 'role_reveal' && me?.role && <RoleCaseSpinner actualRoleId={myRole} roleInfo={me.roleInfo} play={play} />}

        {/* MAXFIY ROL KARTASI (BOSIB TURIB KO'RISH) */}
        {status !== 'lobby' && status !== 'role_reveal' && status !== 'finished' && me?.roleInfo && (
          <div
            onMouseDown={() => setPeeking(true)} onMouseUp={() => setPeeking(false)} onMouseLeave={() => setPeeking(false)}
            onTouchStart={() => setPeeking(true)} onTouchEnd={() => setPeeking(false)} onTouchCancel={() => setPeeking(false)}
            className={`select-none cursor-pointer rounded-2xl p-3.5 border text-center transition shadow-lg backdrop-blur-xl ${
              peeking || isGhost
                ? me.roleInfo.team === 'mafia' ? 'bg-gradient-to-br from-red-900/85 to-slate-900 border-red-400/60'
                : me.roleInfo.team === 'maniak' ? 'bg-gradient-to-br from-purple-900/85 to-slate-900 border-purple-400/60'
                : 'bg-gradient-to-br from-sky-900/85 to-slate-900 border-sky-400/60'
                : 'bg-slate-900/75 border-white/15'
            }`}
          >
            {peeking || isGhost ? (
              <div className="mafia-pop"><p className="text-[10px] uppercase text-sky-300 font-bold">Maxfiy rolingiz</p><p className="text-base font-black">{me.roleInfo.title}</p><p className="text-[11px] text-slate-200 mt-0.5">{me.roleInfo.desc}</p></div>
            ) : (
              <div className="flex items-center justify-center gap-2 py-0.5 text-xs font-bold text-sky-200"><Eye size={16} /> Rolni ko'rish uchun bosib turing (yashirin)</div>
            )}
          </div>
        )}

        {status !== 'lobby' && event?.id && event.id !== 'normal' && (
          <div className="bg-indigo-500/25 backdrop-blur border border-indigo-400/40 rounded-xl p-2.5 text-xs text-indigo-100 flex items-center gap-2">
            <Sparkles size={15} className="text-cyan-300 shrink-0" />
            <span><b>{event.title}:</b> {event.desc}</span>
          </div>
        )}

        {lastMorning && status === 'day_discuss' && (
          <div className="bg-slate-900/80 backdrop-blur border border-amber-400/40 rounded-2xl p-3.5 space-y-1.5 text-xs shadow-lg mafia-pop">
            {lastMorning.killed?.length > 0 ? (
              lastMorning.killed.map((k) => (
                <p key={k.id} className="text-red-300 font-semibold flex items-center gap-1.5"><Skull size={14} /> {k.avatar} <b>{k.name}</b> halok bo'ldi ({k.role})</p>
              ))
            ) : (
              <p className="text-emerald-300 font-semibold">✨ Bu tun hech kim halok bo'lmadi!</p>
            )}
            {lastMorning.savedCount > 0 && <p className="text-sky-300">🩺 Doktor kimnidir qutqardi!</p>}
            {lastMorning.luckyGuessers?.length > 0 && <p className="text-purple-300 font-semibold">🔮 To'g'ri bashorat: {lastMorning.luckyGuessers.join(', ')}</p>}
            {lastMorning.clue && <p className="bg-sky-950/90 border border-sky-400/30 rounded-xl p-2.5 text-cyan-200 font-semibold">{lastMorning.clue}</p>}
          </div>
        )}

        {/* VIZUAL SHAHARCHA MAYDONI (Hamma o'yinchilar jonli holati + interaktiv tanlov) */}
        {['day_discuss', 'day_vote'].includes(status) && (
          <div className="bg-slate-900/75 backdrop-blur border border-white/15 rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-extrabold text-sky-300 uppercase">
                {status === 'day_discuss' ? '🏘️ Shaharcha (gumon qilish uchun bosing)' : '⚖️ Ovoz berish (1 kishini tanlang)'}
              </span>
              {status === 'day_discuss' && me?.isHost && (
                <button type="button" onClick={() => apiCall('/api/mafia/skip-discuss', 'POST', { room_id: roomId }).then(() => fetchRoomState(roomId))} className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-amber-600">
                  ⏩ Ovoz berishga
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {players.map((p) => {
                const ch = CHAR_MAP[p.avatar] || CHARACTERS[0];
                const isMe = p.id === me?.id;
                const susCnt = suspectCounts[p.id] || 0;
                const vCnt = voteCounts[p.id] || 0;
                const isSuspectedByMe = me?.suspectTarget === p.id;
                const isVotedByMe = me?.votedTarget === p.id;
                const canTap = me?.alive && p.alive && !isMe;

                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={!canTap}
                    onClick={() => {
                      if (!canTap) return;
                      play('click');
                      if (status === 'day_discuss') {
                        apiCall('/api/mafia/suspect', 'POST', { room_id: roomId, target: isSuspectedByMe ? '' : p.id }).then(() => fetchRoomState(roomId));
                      } else {
                        apiCall('/api/mafia/vote', 'POST', { room_id: roomId, target: p.id }).then(() => fetchRoomState(roomId));
                      }
                    }}
                    className={`relative p-2.5 rounded-2xl border text-left transition flex items-center justify-between gap-1.5 ${
                      !p.alive
                        ? 'bg-slate-950/50 border-red-900/40 opacity-55'
                        : isVotedByMe || isSuspectedByMe
                        ? 'bg-amber-600/35 border-amber-300 shadow-lg'
                        : isMe
                        ? 'bg-sky-900/40 border-sky-400/50'
                        : 'bg-slate-950/75 border-white/10 hover:border-sky-400/50'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-8 h-8 rounded-xl bg-gradient-to-br ${ch.grad} flex items-center justify-center text-lg shrink-0`}>
                        {p.alive ? p.avatar : '💀'}
                      </span>
                      <div className="min-w-0">
                        <p className={`text-xs font-bold truncate ${!p.alive ? 'line-through text-red-300' : ''}`}>
                          {p.name} {isMe && '(Siz)'}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate">
                          {p.roleTitle || (p.alive ? ch.name : "Halok bo'lgan")}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-0.5 shrink-0">
                      {susCnt > 0 && status === 'day_discuss' && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/30 text-amber-200 text-[10px] font-bold">👀 {susCnt}</span>
                      )}
                      {vCnt > 0 && status === 'day_vote' && (
                        <span className="px-1.5 py-0.5 rounded bg-red-500/40 text-red-100 text-[10px] font-bold">🗳️ {vCnt}</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {status === 'day_vote' && me?.alive && (
              <button type="button" onClick={() => apiCall('/api/mafia/vote', 'POST', { room_id: roomId, target: 'skip' }).then(() => fetchRoomState(roomId))} className={`w-full py-2 rounded-xl text-xs font-bold ${me.votedTarget === 'skip' ? 'bg-sky-600' : 'bg-slate-800'}`}>
                ⏭ Hech kim (O'tkazish)
              </button>
            )}
          </div>
        )}

        {/* TUNGI HARAKAT YOKI ZERIKTIRMAYDIGAN KUTISH O'YINI */}
        {status === 'night' && me?.alive && (
          ['don', 'mafia', 'komissar', 'doktor', 'saboteur', 'lookout', 'maniak'].includes(myRole) && !me.nightSubmitted ? (
            <div className="bg-slate-900/80 backdrop-blur border border-indigo-400/40 rounded-2xl p-4 space-y-3 shadow-lg">
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold text-indigo-300 uppercase">🌙 Tungi nishonni tanlang</p>
                {myRole === 'komissar' && !me.bulletUsed && (
                  <div className="flex gap-1">
                    <button type="button" onClick={() => setKomissarKind('check')} className={`px-2 py-1 rounded-lg text-[10px] font-bold ${komissarKind === 'check' ? 'bg-sky-600' : 'bg-slate-800'}`}>🔍 Tekshirish</button>
                    <button type="button" onClick={() => setKomissarKind('shoot')} className={`px-2 py-1 rounded-lg text-[10px] font-bold ${komissarKind === 'shoot' ? 'bg-red-600' : 'bg-slate-800'}`}>🔫 O'q (1)</button>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {alivePlayers.filter((p) => (myRole === 'doktor' ? true : p.id !== me.id)).map((p) => {
                  const picked = selectedTargets.includes(p.id);
                  const ch = CHAR_MAP[p.avatar] || CHARACTERS[0];
                  return (
                    <button key={p.id} type="button" onClick={() => toggleNightTarget(p.id)} className={`p-2.5 rounded-2xl border text-left text-xs font-bold flex items-center justify-between transition ${picked ? `bg-gradient-to-r ${ch.grad} border-white/70 shadow-lg` : 'bg-slate-950/75 border-white/10'}`}>
                      <span className="flex items-center gap-2 truncate"><span className="text-lg">{p.avatar}</span><span className="truncate">{p.name}</span></span>
                      {picked && <span>🎯</span>}
                    </button>
                  );
                })}
              </div>
              <button type="button" disabled={selectedTargets.length === 0 || busy} onClick={submitNightAction} className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 font-black text-xs shadow-lg disabled:opacity-40">
                Tasdiqlash
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="bg-slate-900/75 border border-purple-400/30 rounded-2xl p-3 space-y-2">
                <p className="text-[11px] font-bold text-purple-300">🔮 Tun Bashorati: Sizningcha kim xavf ostida?</p>
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {alivePlayers.filter((p) => p.id !== me.id).map((p) => (
                    <button key={p.id} type="button" onClick={() => { play('click'); apiCall('/api/mafia/night-guess', 'POST', { room_id: roomId, target: p.id }).then(() => fetchRoomState(roomId)); }} className={`px-2.5 py-1 rounded-xl text-[11px] font-bold shrink-0 border ${me.nightGuess === p.id ? 'bg-purple-600 border-purple-300' : 'bg-slate-950/70 border-white/15'}`}>
                      {p.avatar} {p.name}
                    </button>
                  ))}
                </div>
              </div>
              <IceCatchMiniGame play={play} />
            </div>
          )
        )}

        {/* YAKUNIY HUKM */}
        {status === 'lynch_confirm' && (
          <div className="bg-red-950/80 backdrop-blur border border-red-400/50 rounded-2xl p-4 text-center space-y-3 shadow-xl mafia-pop">
            <p className="text-xs font-bold uppercase text-red-200">⚖️ Sud minbarida:</p>
            <p className="text-2xl font-black">
              {players.find((p) => p.id === room.lynchCandidate)?.avatar} {players.find((p) => p.id === room.lynchCandidate)?.name}
            </p>
            {me?.alive && me.id !== room.lynchCandidate ? (
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => apiCall('/api/mafia/lynch-vote', 'POST', { room_id: roomId, choice: 'yes' }).then(() => fetchRoomState(roomId))} className={`py-2.5 rounded-xl font-bold text-xs ${me.lynchChoice === 'yes' ? 'bg-red-600' : 'bg-slate-800'}`}>👍 Osilsin</button>
                <button type="button" onClick={() => apiCall('/api/mafia/lynch-vote', 'POST', { room_id: roomId, choice: 'no' }).then(() => fetchRoomState(roomId))} className={`py-2.5 rounded-xl font-bold text-xs ${me.lynchChoice === 'no' ? 'bg-emerald-600' : 'bg-slate-800'}`}>👎 Rahm qilinsin</button>
              </div>
            ) : (
              <p className="text-xs text-red-200">Oxirgi so'zingizni chatga yozing!</p>
            )}
          </div>
        )}

        {status === 'avenger_shot' && room.avengerPending === me?.id && (
          <div className="bg-red-950/90 border-2 border-red-400 rounded-2xl p-4 space-y-2.5 mafia-pop">
            <p className="text-sm font-black text-red-200 text-center">💣 Siz Qasoskorsiz! O'zingiz bilan 1 kishini olib keting:</p>
            <div className="grid grid-cols-2 gap-2">
              {alivePlayers.map((p) => (
                <button key={p.id} type="button" onClick={() => { play('shot'); apiCall('/api/mafia/avenger-shot', 'POST', { room_id: roomId, target: p.id }).then(() => fetchRoomState(roomId)); }} className="p-2.5 rounded-xl bg-red-800 hover:bg-red-700 text-xs font-bold">
                  🎯 {p.avatar} {p.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* YAKUN & MVP */}
        {status === 'finished' && (
          <div className="bg-slate-900/85 backdrop-blur-xl border border-amber-400/45 rounded-3xl p-5 space-y-3 text-center shadow-2xl mafia-pop">
            <Crown size={44} className="mx-auto text-amber-400 animate-float-slow" />
            <h2 className="text-xl font-black">
              {room.winner === 'town' && '🔵 Tinch aholi g‘alaba qozondi!'}
              {room.winner === 'mafia' && '🔴 Mafiya g‘alaba qozondi!'}
              {room.winner === 'maniak' && '🟣 Qishki Maniak g‘alaba qozondi!'}
            </h2>
            <div className="space-y-1.5 text-left">
              {players.map((p) => {
                const ch = CHAR_MAP[p.avatar] || CHARACTERS[0];
                return (
                  <div key={p.id} className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-950/80 border border-white/10 text-xs">
                    <div className="flex items-center gap-2.5">
                      <span>{p.alive ? '✨' : '💀'}</span>
                      <span className={`w-8 h-8 rounded-xl bg-gradient-to-br ${ch.grad} flex items-center justify-center text-lg`}>{p.avatar}</span>
                      <div><p className="font-bold">{p.name}</p><p className="text-[10px] text-sky-300">{p.roleTitle}</p></div>
                    </div>
                    {p.id !== me?.id ? (
                      <button type="button" onClick={() => apiCall('/api/mafia/mvp', 'POST', { room_id: roomId, target: p.id }).then(() => fetchRoomState(roomId))} className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${me?.mvpVote === p.id ? 'bg-amber-500 text-black' : 'bg-slate-800'}`}>
                        ⭐️ MVP ({p.mvpVotes})
                      </button>
                    ) : (
                      <span className="text-[10px] text-amber-300 font-bold">⭐️ {p.mvpVotes}</span>
                    )}
                  </div>
                );
              })}
            </div>
            <button type="button" onClick={() => apiCall('/api/mafia/restart', 'POST', { room_id: roomId }).then(() => fetchRoomState(roomId))} className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 font-black text-sm shadow-lg">
              🔄 Yana o'ynash
            </button>
          </div>
        )}

        {privateLogs?.length > 0 && status !== 'lobby' && (
          <div className="bg-sky-950/75 border border-sky-400/30 rounded-2xl p-3 text-xs space-y-1">
            {privateLogs.slice(-3).map((l, i) => <p key={i} className="text-sky-200 font-semibold">{l}</p>)}
          </div>
        )}

        {/* CHAT + TEZKOR IBORALAR */}
        {status !== 'lobby' && (
          <div className="bg-slate-900/75 backdrop-blur-xl border border-white/15 rounded-2xl p-3.5 space-y-2.5">
            <div className="flex gap-1.5">
              <button type="button" onClick={() => setChatChannel('public')} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${chatChannel === 'public' ? 'bg-sky-600' : 'bg-slate-800'}`}>💬 Shaharcha</button>
              {(isGhost || status === 'finished') && (
                <button type="button" onClick={() => setChatChannel('ghost')} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 ${chatChannel === 'ghost' ? 'bg-purple-600' : 'bg-slate-800'}`}><Ghost size={12} /> Arvohlar</button>
              )}
              {(['don', 'mafia'].includes(myRole) || isGhost) && (
                <button type="button" onClick={() => setChatChannel('mafia')} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${chatChannel === 'mafia' ? 'bg-red-600' : 'bg-slate-800'}`}>🕶️ Mafiya</button>
              )}
            </div>

            {status === 'day_discuss' && me?.alive && (
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {QUICK_TAUNTS.map((qt) => (
                  <button key={qt} type="button" onClick={() => sendChatText(qt, 'public')} className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/30 text-[10px] font-bold whitespace-nowrap text-sky-100">
                    ⚡ {qt}
                  </button>
                ))}
              </div>
            )}

            <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1 text-xs">
              {chat.filter((m) => m.channel === chatChannel).length === 0 ? (
                <p className="text-slate-400 text-center py-3">Xabarlar yo'q</p>
              ) : (
                chat.filter((m) => m.channel === chatChannel).map((m) => (
                  <div key={m.id} className="bg-slate-950/75 border border-white/5 rounded-xl px-3 py-1.5">
                    <span className="font-bold text-sky-300">{m.avatar} {m.name}: </span>
                    <span className="text-slate-100">{m.text}</span>
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={(e) => { e.preventDefault(); const t = chatText; setChatText(''); sendChatText(t, chatChannel); }} className="flex gap-2">
              <input value={chatText} onChange={(e) => setChatText(e.target.value)} placeholder="Xabar yozing..." className="flex-1 px-3 py-2 rounded-xl bg-slate-950/80 border border-white/15 text-xs outline-none focus:border-sky-400" />
              <button type="submit" className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500"><Send size={14} /></button>
            </form>
          </div>
        )}
      </div>

      {/* FC USLUBIDAGI JONLI EMOJI REAKSIYA PANELI */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-slate-950/85 backdrop-blur-xl border-t border-white/10 px-2 py-2">
        <div className="max-w-md mx-auto flex items-center justify-between gap-1 overflow-x-auto">
          {FC_REACTIONS.map((rx) => (
            <button key={rx.emoji} type="button" onClick={() => sendReaction(rx)} title={rx.label} className="flex-1 min-w-[40px] py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/25 active:scale-125 transition text-xl flex items-center justify-center">
              {rx.emoji}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
   }
