import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check, Clock, Copy, Crown, Eye, Ghost, Lock, Moon, Send,
  Share2, Skull, SlidersHorizontal, Sparkles, Sun, Users, Volume2, VolumeX,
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

function useMafiaSound() {
  const [muted, setMuted] = useState(false);
  const ctxRef = useRef(null);

  const play = useCallback((kind) => {
    if (muted) return;
    try {
      if (!ctxRef.current) {
        ctxRef.current = new (window.AudioContext || window.webkitAudioContext)();
      }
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
      if (kind === 'night') { tone(240, 0, 0.35, 0.08); tone(180, 0.2, 0.45, 0.08); }
      else if (kind === 'day') { tone(523, 0, 0.14); tone(659, 0.12, 0.16); tone(784, 0.24, 0.25); }
      else if (kind === 'win') { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.3)); }
      else if (kind === 'click') { tone(720, 0, 0.05, 0.04, 'square'); }
    } catch { /* silent */ }
  }, [muted]);

  return { muted, toggle: () => setMuted((m) => !m), play };
}

export default function MafiaApp() {
  usePageTitle('🕵️‍♂️ Qishki Mafia');
  const { muted, toggle: toggleSound, play } = useMafiaSound();

  const [initData, setInitData] = useState('');
  const [stage, setStage] = useState('loading'); // loading | outside | entry | room
  const [roomId, setRoomId] = useState('');
  const [room, setRoom] = useState(null);
  const [errMsg, setErrMsg] = useState('');
  const [copiedNotice, setCopiedNotice] = useState('');

  const [nick, setNick] = useState('');
  const [avatar, setAvatar] = useState('🐺');
  const [joinCode, setJoinCode] = useState('');

  const [peeking, setPeeking] = useState(false);
  const [selectedTargets, setSelectedTargets] = useState([]);
  const [komissarKind, setKomissarKind] = useState('check');
  const [chatText, setChatText] = useState('');
  const [chatChannel, setChatChannel] = useState('public');
  const [busy, setBusy] = useState(false);

  const prevStatusRef = useRef('');
  const maxPhaseSecRef = useRef(35);
  const chatEndRef = useRef(null);

  const apiCall = useCallback(async (path, method = 'GET', body = null, customInit = null) => {
    const hdrs = { 'X-Telegram-Init-Data': customInit || initData };
    if (body) hdrs['Content-Type'] = 'application/json';
    const res = await fetch(`${API_URL}${path}`, {
      method,
      headers: hdrs,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Xatolik');
    return data;
  }, [initData]);

  const fetchRoomState = useCallback(async (rid, customInit = null) => {
    const data = await apiCall(`/api/mafia/state?room_id=${encodeURIComponent(rid)}`, 'GET', null, customInit);
    setRoom(data);
    setRoomId(data.roomId);
    setStage('room');

    if (prevStatusRef.current !== data.status) {
      if (data.status === 'night') play('night');
      else if (data.status === 'day_discuss') play('day');
      else if (data.status === 'finished') play('win');
      setSelectedTargets([]);
      setKomissarKind('check');
      maxPhaseSecRef.current = Math.max(data.secondsLeft || 35, 10);
      prevStatusRef.current = data.status;
    }

    if (data.me && !data.me.alive && data.status !== 'finished') {
      setChatChannel((c) => (c === 'public' ? 'ghost' : c));
    } else if (data.status === 'night' && ['don', 'mafia'].includes(data.me?.role)) {
      setChatChannel('mafia');
    } else {
      setChatChannel('public');
    }
    return data;
  }, [apiCall, play]);

  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    if (!tg || !tg.initData) {
      setStage('outside');
      return;
    }
    tg.ready();
    tg.expand();
    const u = tg.initDataUnsafe?.user;
    if (u?.first_name) setNick(u.first_name);
    setInitData(tg.initData);

    const params = new URLSearchParams(window.location.search);
    const paramRoom = (params.get('room') || '').trim();
    const paramGroup = (params.get('group') || '').trim();

    if (paramRoom || paramGroup) {
      apiCall(
        '/api/mafia/join',
        'POST',
        { room_id: paramRoom, group_chat_id: paramGroup, name: u?.first_name || '', avatar: '🐺' },
        tg.initData
      )
        .then((res) => fetchRoomState(res.roomId, tg.initData))
        .catch((err) => {
          setErrMsg(err.message);
          setStage('entry');
        });
    } else {
      setStage('entry');
    }
  }, [apiCall, fetchRoomState]);

  useEffect(() => {
    if (stage !== 'room' || !roomId || !initData) return;
    const id = setInterval(() => {
      fetchRoomState(roomId).catch(() => {});
    }, 1500);
    return () => clearInterval(id);
  }, [stage, roomId, initData, fetchRoomState]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room?.chat?.length, chatChannel]);

  const showCopyToast = (msg) => {
    setCopiedNotice(msg);
    setTimeout(() => setCopiedNotice(''), 2500);
  };

  const handleCreateRoom = async () => {
    setErrMsg('');
    setBusy(true);
    try {
      play('click');
      const res = await apiCall('/api/mafia/create', 'POST', { name: nick, avatar });
      await fetchRoomState(res.roomId);
    } catch (e) { setErrMsg(e.message); }
    finally { setBusy(false); }
  };

  const handleJoinRoom = async (e) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setErrMsg('');
    setBusy(true);
    try {
      play('click');
      const res = await apiCall('/api/mafia/join', 'POST', { room_id: joinCode.trim(), name: nick, avatar });
      await fetchRoomState(res.roomId);
    } catch (e2) { setErrMsg(e2.message); }
    finally { setBusy(false); }
  };

  const copyCode = () => {
    if (!roomId) return;
    navigator.clipboard?.writeText(roomId).catch(() => {});
    play('click');
    showCopyToast(`Kod nusxalandi: ${roomId}`);
  };

  const shareInvite = () => {
    play('click');
    const botUser = room?.botUsername || import.meta.env.VITE_BOT_USERNAME || '';
    const inviteUrl = botUser
      ? `https://t.me/${botUser}?start=mafia_r${roomId}`
      : '';
    const shareText = `🕵️‍♂️❄️ Qishki Mafia o'yiniga qo'shiling!\n🔑 Xona kodi: ${roomId}\n(Ro'yxatdan o'tish shart emas!)`;

    const tg = window.Telegram?.WebApp;
    if (inviteUrl && tg?.openTelegramLink) {
      tg.openTelegramLink(
        `https://t.me/share/url?url=${encodeURIComponent(inviteUrl)}&text=${encodeURIComponent(shareText)}`
      );
      return;
    }
    navigator.clipboard?.writeText(inviteUrl ? `${shareText}\n${inviteUrl}` : shareText).catch(() => {});
    showCopyToast('Taklif xabari nusxalandi!');
  };

  const sendChat = async (e) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    const txt = chatText.trim();
    setChatText('');
    try {
      await apiCall('/api/mafia/chat', 'POST', { room_id: roomId, channel: chatChannel, text: txt });
      await fetchRoomState(roomId);
    } catch (err) { setErrMsg(err.message); }
  };

  const submitNightAction = async () => {
    if (selectedTargets.length === 0 || busy) return;
    setBusy(true);
    try {
      play('click');
      await apiCall('/api/mafia/night-action', 'POST', {
        room_id: roomId,
        kind: room?.me?.role === 'komissar' ? komissarKind : 'action',
        target: selectedTargets[0],
        targets: selectedTargets,
      });
      await fetchRoomState(roomId);
    } catch (e) { setErrMsg(e.message); }
    finally { setBusy(false); }
  };

  const updateHostSettings = async (patch) => {
    if (!room?.me?.isHost) return;
    const next = { ...(room.settings || {}), ...patch };
    try {
      await apiCall('/api/mafia/settings', 'POST', { room_id: roomId, ...next });
      await fetchRoomState(roomId);
    } catch (e) { setErrMsg(e.message); }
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
    setSelectedTargets((prev) => {
      if (prev.includes(pid)) return prev.filter((x) => x !== pid);
      if (maxNightTargets === 1) return [pid];
      return [...prev, pid].slice(-maxNightTargets);
    });
  };

  /* ===================== LOADING / OUTSIDE ===================== */
  if (stage === 'loading') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-950 via-sky-950 to-indigo-950 text-white flex items-center justify-center p-6">
        <div className="text-center anim-pop">
          <div className="relative w-24 h-24 mx-auto mb-5">
            <div className="absolute inset-0 rounded-full border-4 border-sky-400/25" />
            <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-sky-400 animate-spin" />
            <div className="absolute inset-0 flex items-center justify-center text-4xl">🕵️‍♂️</div>
          </div>
          <p className="text-sm font-extrabold tracking-wide text-sky-200">
            ❄️ Qishki Mafia yuklanmoqda...
          </p>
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
          <p className="text-sm text-sky-100/90 leading-relaxed">
            Botdagi <b>/mafia</b> buyrug'i orqali Telegram ichidan oching (ro'yxatdan o'tish shart emas!).
          </p>
        </div>
      </div>
    );
  }

  /* ===================== ENTRY ===================== */
  if (stage === 'entry') {
    const selectedChar = CHAR_MAP[avatar] || CHARACTERS[0];
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-950 via-sky-950 to-indigo-950 text-white p-4 pb-12">
        <div className="max-w-md mx-auto space-y-4 pt-2">
          <div className="relative overflow-hidden rounded-3xl p-6 border border-sky-400/30 bg-gradient-to-br from-sky-500/20 via-indigo-600/20 to-slate-900/60 backdrop-blur-xl text-center shadow-2xl anim-pop">
            <div className={`w-20 h-20 mx-auto rounded-3xl bg-gradient-to-br ${selectedChar.grad} flex items-center justify-center text-5xl shadow-xl mb-3 animate-float-slow border border-white/25`}>
              {selectedChar.id}
            </div>
            <span className="inline-block text-[10px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full bg-sky-400/20 text-sky-200 border border-sky-300/30">
              ❄️ Sirli Shaharcha · Ro'yxatdan o'tishsiz
            </span>
            <h1 className="text-3xl font-black mt-2 tracking-tight">Qishki Mafia</h1>
            <p className="text-xs text-sky-200/80 mt-1">
              Tanlangan obraz: <b>{selectedChar.name}</b> ({selectedChar.tag})
            </p>
          </div>

          {errMsg && (
            <div className="bg-red-950/80 border border-red-400/50 text-red-200 text-xs p-3 rounded-2xl font-semibold">
              ⚠️ {errMsg}
            </div>
          )}

          <div className="bg-white/[0.07] backdrop-blur-xl border border-white/15 rounded-3xl p-5 space-y-4 shadow-2xl">
            <div>
              <label className="block text-xs font-bold text-sky-200 mb-1.5">
                O'yindagi ismingiz
              </label>
              <input
                value={nick}
                onChange={(e) => setNick(e.target.value)}
                maxLength={24}
                placeholder="Ismingizni yozing..."
                className="w-full px-4 py-3 rounded-2xl bg-slate-900/80 border border-sky-400/30 text-white text-sm font-semibold outline-none focus:border-sky-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-sky-200 mb-2">
                Personajingizni tanlang
              </label>
              <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                {CHARACTERS.map((c) => {
                  const active = avatar === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => { play('click'); setAvatar(c.id); }}
                      className={`p-2.5 rounded-2xl border text-left flex items-center gap-2.5 transition ${
                        active
                          ? `bg-gradient-to-r ${c.grad} border-white/60 shadow-lg scale-[1.02]`
                          : 'bg-slate-900/70 border-white/10 hover:bg-slate-800/80'
                      }`}
                    >
                      <span className="text-2xl shrink-0">{c.id}</span>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-white truncate">{c.name}</p>
                        <p className="text-[10px] text-white/75 truncate">{c.tag}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleCreateRoom}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 font-black text-sm shadow-lg shadow-sky-500/30 hover:brightness-110 active:scale-[0.99] transition"
            >
              🏠 Yangi xona ochish
            </button>

            <form onSubmit={handleJoinRoom} className="pt-3 border-t border-white/10 flex gap-2">
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Xona kodi (MF4821)"
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-white/15 text-white text-sm font-mono uppercase outline-none focus:border-emerald-400"
              />
              <button
                type="submit"
                disabled={busy || !joinCode.trim()}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 font-extrabold text-sm shadow disabled:opacity-40"
              >
                Kirish
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  /* ===================== ROOM ===================== */
  if (!room) return null;
  const { status, me, players, secondsLeft, event, lastMorning, chat, privateLogs } = room;
  const isNight = status === 'night';
  const isTrial = status === 'lynch_confirm' || status === 'avenger_shot';
  const isGhost = me && !me.alive && status !== 'finished';
  const alivePlayers = players.filter((p) => p.alive);
  const myRole = me?.role || '';

  const bgGradient = isTrial
    ? 'from-red-950 via-slate-950 to-slate-950'
    : isNight
    ? 'from-slate-950 via-indigo-950 to-slate-950'
    : 'from-sky-950 via-slate-900 to-slate-950';

  const timerPct = Math.max(0, Math.min(1, secondsLeft / Math.max(maxPhaseSecRef.current, 1)));
  const circ = 2 * Math.PI * 15;

  return (
    <div className={`min-h-screen pb-10 bg-gradient-to-b ${bgGradient} text-white transition-colors duration-700`}>
      <div className="max-w-md mx-auto px-3.5 pt-3 space-y-3">
        {/* TOP HEADER + CIRCULAR TIMER */}
        <div className="bg-white/[0.08] backdrop-blur-xl border border-white/15 rounded-2xl px-3.5 py-2.5 flex items-center justify-between shadow-lg">
          <div className="flex items-center gap-2.5">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isNight ? 'bg-indigo-500/30' : 'bg-amber-500/20'}`}>
              {isNight ? <Moon size={20} className="text-indigo-300" /> : <Sun size={20} className="text-amber-300" />}
            </div>
            <div>
              <p className="text-xs font-black tracking-tight">
                {status === 'lobby' && `Lobby · ${roomId}`}
                {status === 'role_reveal' && '🎭 Rollar tarqatildi'}
                {status === 'night' && `🌙 ${room.round}-Tun`}
                {status === 'day_discuss' && `☀️ ${room.round}-Kun · Muhokama`}
                {status === 'day_vote' && `⚖️ ${room.round}-Kun · Ovoz berish`}
                {status === 'lynch_confirm' && '⚖️ Yakuniy hukm'}
                {status === 'avenger_shot' && '💣 Qasoskor o‘qi!'}
                {status === 'finished' && '🏆 O‘yin yakunlandi'}
              </p>
              <p className="text-[10px] text-sky-300 font-semibold">
                Tirik: {alivePlayers.length}/{players.length} {isGhost && '· 👻 Arvoh'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {secondsLeft > 0 && (
              <div className="relative w-11 h-11">
                <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                  <circle cx="18" cy="18" r="15" fill="rgba(0,0,0,0.3)" />
                  <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="3" />
                  <circle
                    cx="18" cy="18" r="15" fill="none"
                    stroke={secondsLeft <= 7 ? '#f87171' : '#38bdf8'}
                    strokeWidth="3.2" strokeLinecap="round"
                    strokeDasharray={`${timerPct * circ} ${circ}`}
                    style={{ transition: 'stroke-dasharray 1s linear' }}
                  />
                </svg>
                <div className={`absolute inset-0 flex items-center justify-center text-xs font-black ${secondsLeft <= 7 ? 'text-red-300 animate-pulse' : 'text-white'}`}>
                  {secondsLeft}
                </div>
              </div>
            )}
            <button type="button" onClick={toggleSound} className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 transition">
              {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
          </div>
        </div>

        {copiedNotice && (
          <div className="bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-bold px-3 py-2 rounded-xl text-center anim-pop">
            ✅ {copiedNotice}
          </div>
        )}

        {errMsg && (
          <div className="bg-red-950/80 border border-red-400/50 text-red-200 text-xs p-2.5 rounded-xl">
            ⚠️ {errMsg}
          </div>
        )}

        {/* LOBBY */}
        {status === 'lobby' && (
          <div className="space-y-3 anim-pop">
            <div className="rounded-3xl p-4 bg-gradient-to-br from-sky-500/25 via-blue-600/20 to-indigo-700/25 border border-sky-300/30 space-y-3 shadow-xl">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] text-sky-200 font-semibold">Xona kodi</p>
                  <p className="text-3xl font-black font-mono tracking-widest text-white">{roomId}</p>
                </div>
                <button
                  type="button"
                  onClick={copyCode}
                  className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Copy size={14} /> Kodni nusxalash
                </button>
              </div>

              <button
                type="button"
                onClick={shareInvite}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-110 font-black text-sm shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2 transition"
              >
                <Share2 size={16} /> Do'stlarga taklif yuborish (1 klikda kirish)
              </button>
            </div>

            {/* Personaj almashtirish */}
            <div className="bg-white/[0.06] backdrop-blur border border-white/10 rounded-2xl p-3">
              <p className="text-[11px] font-bold text-sky-200 mb-2">Personajni almashtirish:</p>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {CHARACTERS.map((c) => {
                  const active = me?.avatar === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        play('click');
                        apiCall('/api/mafia/join', 'POST', { room_id: roomId, avatar: c.id }).then(() => fetchRoomState(roomId));
                      }}
                      className={`px-2.5 py-1.5 rounded-xl border shrink-0 flex items-center gap-1.5 text-xs font-bold transition ${
                        active ? `bg-gradient-to-r ${c.grad} border-white/60` : 'bg-slate-900/70 border-white/10'
                      }`}
                    >
                      <span>{c.id}</span>
                      <span className="text-[10px]">{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* O'yinchilar ro'yxati */}
            <div className="bg-white/[0.07] backdrop-blur border border-white/15 rounded-2xl p-4 space-y-2.5">
              <div className="flex justify-between items-center">
                <span className="text-xs font-extrabold text-sky-300 uppercase flex items-center gap-1.5">
                  <Users size={14} /> O'yinchilar ({players.length}/16)
                </span>
                <span className="text-[11px] text-slate-300">Kamida 4 kishi</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {players.map((p) => {
                  const ch = CHAR_MAP[p.avatar] || CHARACTERS[0];
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-900/75 border border-white/10 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-8 h-8 rounded-xl bg-gradient-to-br ${ch.grad} flex items-center justify-center text-lg shrink-0`}>
                          {p.avatar}
                        </span>
                        <div className="min-w-0">
                          <p className="font-bold truncate flex items-center gap-1">
                            <span className="truncate">{p.name}</span>
                            {p.isHost && <Crown size={11} className="text-amber-400 shrink-0" />}
                          </p>
                          <p className="text-[10px] text-slate-400 truncate">{ch.name}</p>
                        </div>
                      </div>
                      <span>{p.ready ? '✅' : '⏳'}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Host sozlamalari */}
            {me?.isHost && (
              <div className="bg-white/[0.06] border border-white/10 rounded-2xl p-3.5 space-y-2 text-xs">
                <p className="font-bold text-sky-300 flex items-center gap-1.5">
                  <SlidersHorizontal size={14} /> Xona sozlamalari
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => updateHostSettings({ clues: !room.settings?.clues })}
                    className={`px-3 py-1.5 rounded-xl font-bold border ${
                      room.settings?.clues ? 'bg-sky-500/30 border-sky-400 text-sky-100' : 'bg-slate-800 border-slate-700 text-slate-400'
                    }`}
                  >
                    🔎 Dalillar: {room.settings?.clues ? 'Yoqilgan' : "O'chiq"}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateHostSettings({ events: !room.settings?.events })}
                    className={`px-3 py-1.5 rounded-xl font-bold border ${
                      room.settings?.events ? 'bg-indigo-500/30 border-indigo-400 text-indigo-100' : 'bg-slate-800 border-slate-700 text-slate-400'
                    }`}
                  >
                    ❄️ Hodisalar: {room.settings?.events ? 'Yoqilgan' : "O'chiq"}
                  </button>
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => apiCall('/api/mafia/join', 'POST', { room_id: roomId, ready: !me?.ready }).then(() => fetchRoomState(roomId))}
                className={`flex-1 py-3.5 rounded-2xl font-extrabold text-sm transition ${
                  me?.ready ? 'bg-emerald-600 shadow-lg shadow-emerald-600/25' : 'bg-slate-800 border border-white/15'
                }`}
              >
                {me?.ready ? '✅ Tayyorman' : 'Tayyor bo‘lish'}
              </button>
              {me?.isHost && (
                <button
                  type="button"
                  disabled={players.length < 4 || busy}
                  onClick={() => apiCall('/api/mafia/start', 'POST', { room_id: roomId }).then(() => fetchRoomState(roomId)).catch((e) => setErrMsg(e.message))}
                  className="flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 font-black text-sm shadow-lg shadow-amber-500/25 disabled:opacity-40"
                >
                  🚀 Boshlash ({players.length}/4+)
                </button>
              )}
            </div>
          </div>
        )}

        {/* MAXFIY ROL KARTASI (Bosib turib ko'rish) */}
        {status !== 'lobby' && status !== 'finished' && me?.roleInfo && (
          <div
            onMouseDown={() => setPeeking(true)}
            onMouseUp={() => setPeeking(false)}
            onMouseLeave={() => setPeeking(false)}
            onTouchStart={() => setPeeking(true)}
            onTouchEnd={() => setPeeking(false)}
            onTouchCancel={() => setPeeking(false)}
            className={`select-none cursor-pointer rounded-2xl p-4 border text-center transition shadow-lg ${
              peeking || status === 'role_reveal' || isGhost
                ? me.roleInfo.team === 'mafia'
                  ? 'bg-gradient-to-br from-red-900/80 to-slate-900 border-red-400/60'
                  : me.roleInfo.team === 'maniak'
                  ? 'bg-gradient-to-br from-purple-900/80 to-slate-900 border-purple-400/60'
                  : 'bg-gradient-to-br from-sky-900/80 to-slate-900 border-sky-400/60'
                : 'bg-white/[0.07] border-white/15'
            }`}
          >
            {peeking || status === 'role_reveal' || isGhost ? (
              <div className="anim-pop">
                <p className="text-[10px] uppercase tracking-widest text-sky-300 font-bold">Sizning maxfiy rolingiz</p>
                <p className="text-lg font-black mt-0.5">{me.roleInfo.title}</p>
                <p className="text-xs text-slate-200 mt-1 leading-relaxed">{me.roleInfo.desc}</p>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-2 py-1 text-xs font-bold text-sky-200">
                <Eye size={16} /> Rolni ko'rish uchun bosib turing (yashirin)
              </div>
            )}
          </div>
        )}

        {status !== 'lobby' && event?.id && event.id !== 'normal' && (
          <div className="bg-indigo-500/20 border border-indigo-400/40 rounded-xl p-2.5 text-xs text-indigo-100 flex items-center gap-2">
            <Sparkles size={16} className="text-cyan-300 shrink-0" />
            <span><b>{event.title}:</b> {event.desc}</span>
          </div>
        )}

        {lastMorning && status === 'day_discuss' && (
          <div className="bg-white/[0.08] backdrop-blur border border-amber-400/35 rounded-2xl p-3.5 space-y-1.5 text-xs shadow">
            <p className="font-extrabold text-amber-300">☀️ {lastMorning.round}-tong xabarlari:</p>
            {lastMorning.killed?.length > 0 ? (
              lastMorning.killed.map((k) => (
                <p key={k.id} className="text-red-300 font-semibold">
                  💀 {k.avatar} <b>{k.name}</b> bu tun halok bo'ldi ({k.role})
                </p>
              ))
            ) : (
              <p className="text-emerald-300 font-semibold">✨ Bu tun hech kim halok bo'lmadi!</p>
            )}
            {lastMorning.savedCount > 0 && (
              <p className="text-sky-300">🩺 Doktor kimnidir o'limdan saqlab qoldi!</p>
            )}
            {lastMorning.clue && (
              <p className="bg-sky-950/80 border border-sky-400/30 rounded-xl p-2.5 text-cyan-200 font-semibold">
                {lastMorning.clue}
              </p>
            )}
          </div>
        )}

        {/* TUNGI HARAKAT */}
        {status === 'night' && me?.alive && ['don', 'mafia', 'komissar', 'doktor', 'saboteur', 'maniak'].includes(myRole) && (
          <div className="bg-white/[0.08] backdrop-blur border border-indigo-400/40 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-extrabold text-indigo-300 uppercase">
                {me.nightSubmitted ? '✅ Harakat yuborildi' : '🌙 Tungi nishonni tanlang'}
              </p>
              {myRole === 'komissar' && !me.bulletUsed && (
                <div className="flex gap-1">
                  <button type="button" onClick={() => setKomissarKind('check')} className={`px-2 py-1 rounded-lg text-[10px] font-bold ${komissarKind === 'check' ? 'bg-sky-600' : 'bg-slate-800'}`}>🔍 Tekshirish</button>
                  <button type="button" onClick={() => setKomissarKind('shoot')} className={`px-2 py-1 rounded-lg text-[10px] font-bold ${komissarKind === 'shoot' ? 'bg-red-600' : 'bg-slate-800'}`}>🔫 O'q (1)</button>
                </div>
              )}
            </div>

            {!me.nightSubmitted && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  {alivePlayers
                    .filter((p) => (myRole === 'doktor' ? true : p.id !== me.id))
                    .map((p) => {
                      const picked = selectedTargets.includes(p.id);
                      const ch = CHAR_MAP[p.avatar] || CHARACTERS[0];
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => toggleNightTarget(p.id)}
                          className={`p-2.5 rounded-xl border text-left text-xs font-bold flex items-center gap-2 transition ${
                            picked ? `bg-gradient-to-r ${ch.grad} border-white/60 shadow-lg` : 'bg-slate-900/75 border-white/10'
                          }`}
                        >
                          <span className="text-lg">{p.avatar}</span>
                          <span className="truncate">{p.name}</span>
                        </button>
                      );
                    })}
                </div>
                <button
                  type="button"
                  disabled={selectedTargets.length === 0 || busy}
                  onClick={submitNightAction}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 font-bold text-xs disabled:opacity-40"
                >
                  Tasdiqlash
                </button>
              </>
            )}
          </div>
        )}

        {/* KUNDUZGI OVOZ BERISH */}
        {status === 'day_vote' && me?.alive && (
          <div className="bg-white/[0.08] backdrop-blur border border-amber-400/40 rounded-2xl p-4 space-y-2.5">
            <p className="text-xs font-extrabold text-amber-300 uppercase">⚖️ Kimni sudga chiqaramiz?</p>
            <div className="grid grid-cols-2 gap-2">
              {alivePlayers.filter((p) => p.id !== me.id).map((p) => {
                const voteCount = Object.values(room.dayVotes || {}).filter((v) => v === p.id).length;
                const votedMe = me.votedTarget === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => apiCall('/api/mafia/vote', 'POST', { room_id: roomId, target: p.id }).then(() => fetchRoomState(roomId))}
                    className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between transition ${
                      votedMe ? 'bg-amber-600 border-amber-300 shadow' : 'bg-slate-900/75 border-white/10'
                    }`}
                  >
                    <span className="truncate">{p.avatar} {p.name}</span>
                    {voteCount > 0 && <span className="px-1.5 py-0.5 rounded bg-black/40 text-[10px]">{voteCount}</span>}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => apiCall('/api/mafia/vote', 'POST', { room_id: roomId, target: 'skip' }).then(() => fetchRoomState(roomId))}
              className={`w-full py-2 rounded-xl text-xs font-bold ${me.votedTarget === 'skip' ? 'bg-sky-600' : 'bg-slate-800'}`}
            >
              ⏭ Hech kim (O'tkazish)
            </button>
          </div>
        )}

        {/* YAKUNIY HUKM */}
        {status === 'lynch_confirm' && (
          <div className="bg-red-950/75 border border-red-400/50 rounded-2xl p-4 text-center space-y-3">
            <p className="text-xs font-bold uppercase text-red-200">⚖️ Sud minbarida:</p>
            <p className="text-xl font-black">
              {players.find((p) => p.id === room.lynchCandidate)?.avatar}{' '}
              {players.find((p) => p.id === room.lynchCandidate)?.name}
            </p>
            {me?.alive && me.id !== room.lynchCandidate ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => apiCall('/api/mafia/lynch-vote', 'POST', { room_id: roomId, choice: 'yes' }).then(() => fetchRoomState(roomId))}
                  className={`py-2.5 rounded-xl font-bold text-xs ${me.lynchChoice === 'yes' ? 'bg-red-600' : 'bg-slate-800'}`}
                >
                  👍 Osilsin
                </button>
                <button
                  type="button"
                  onClick={() => apiCall('/api/mafia/lynch-vote', 'POST', { room_id: roomId, choice: 'no' }).then(() => fetchRoomState(roomId))}
                  className={`py-2.5 rounded-xl font-bold text-xs ${me.lynchChoice === 'no' ? 'bg-emerald-600' : 'bg-slate-800'}`}
                >
                  👎 Rahm qilinsin
                </button>
              </div>
            ) : (
              <p className="text-xs text-red-200">Oxirgi so'zingizni chatga yozing!</p>
            )}
          </div>
        )}

        {/* QASOSKOR O'QI */}
        {status === 'avenger_shot' && room.avengerPending === me?.id && (
          <div className="bg-red-950/90 border-2 border-red-400 rounded-2xl p-4 space-y-2.5">
            <p className="text-sm font-black text-red-200 text-center">💣 Siz Qasoskorsiz! O'zingiz bilan 1 kishini olib keting:</p>
            <div className="grid grid-cols-2 gap-2">
              {alivePlayers.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => apiCall('/api/mafia/avenger-shot', 'POST', { room_id: roomId, target: p.id }).then(() => fetchRoomState(roomId))}
                  className="p-2.5 rounded-xl bg-red-800 hover:bg-red-700 text-xs font-bold"
                >
                  🎯 {p.avatar} {p.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* YAKUN & MVP */}
        {status === 'finished' && (
          <div className="bg-white/[0.08] backdrop-blur-xl border border-amber-400/40 rounded-3xl p-5 space-y-3 text-center shadow-2xl anim-pop">
            <Crown size={42} className="mx-auto text-amber-400 animate-float-slow" />
            <h2 className="text-xl font-black">
              {room.winner === 'town' && '🔵 Tinch aholi g‘alaba qozondi!'}
              {room.winner === 'mafia' && '🔴 Mafiya g‘alaba qozondi!'}
              {room.winner === 'maniak' && '🟣 Qishki Maniak g‘alaba qozondi!'}
            </h2>
            <div className="space-y-1.5 text-left">
              {players.map((p) => {
                const ch = CHAR_MAP[p.avatar] || CHARACTERS[0];
                return (
                  <div key={p.id} className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-900/80 border border-white/10 text-xs">
                    <div className="flex items-center gap-2.5">
                      <span>{p.alive ? '✨' : '💀'}</span>
                      <span className={`w-8 h-8 rounded-xl bg-gradient-to-br ${ch.grad} flex items-center justify-center text-lg`}>
                        {p.avatar}
                      </span>
                      <div>
                        <p className="font-bold">{p.name}</p>
                        <p className="text-[10px] text-sky-300">{p.roleTitle}</p>
                      </div>
                    </div>
                    {p.id !== me?.id ? (
                      <button
                        type="button"
                        onClick={() => apiCall('/api/mafia/mvp', 'POST', { room_id: roomId, target: p.id }).then(() => fetchRoomState(roomId))}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${me?.mvpVote === p.id ? 'bg-amber-500 text-black' : 'bg-slate-800'}`}
                      >
                        ⭐️ MVP ({p.mvpVotes})
                      </button>
                    ) : (
                      <span className="text-[10px] text-amber-300 font-bold">⭐️ {p.mvpVotes}</span>
                    )}
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => apiCall('/api/mafia/restart', 'POST', { room_id: roomId }).then(() => fetchRoomState(roomId))}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 font-black text-sm shadow-lg"
            >
              🔄 Yana o'ynash
            </button>
          </div>
        )}

        {privateLogs?.length > 0 && status !== 'lobby' && (
          <div className="bg-sky-950/70 border border-sky-400/30 rounded-2xl p-3 text-xs space-y-1">
            {privateLogs.slice(-3).map((l, i) => (
              <p key={i} className="text-sky-200 font-semibold">{l}</p>
            ))}
          </div>
        )}

        {/* CHAT + GUMON */}
        {status !== 'lobby' && (
          <div className="bg-white/[0.07] backdrop-blur-xl border border-white/15 rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-1.5">
                <button type="button" onClick={() => setChatChannel('public')} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${chatChannel === 'public' ? 'bg-sky-600' : 'bg-slate-800'}`}>
                  💬 Umumiy
                </button>
                {(isGhost || status === 'finished') && (
                  <button type="button" onClick={() => setChatChannel('ghost')} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 ${chatChannel === 'ghost' ? 'bg-purple-600' : 'bg-slate-800'}`}>
                    <Ghost size={12} /> Arvohlar
                  </button>
                )}
                {(['don', 'mafia'].includes(myRole) || isGhost) && (
                  <button type="button" onClick={() => setChatChannel('mafia')} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${chatChannel === 'mafia' ? 'bg-red-600' : 'bg-slate-800'}`}>
                    🕶️ Mafiya
                  </button>
                )}
              </div>

              {status === 'day_discuss' && me?.isHost && (
                <button
                  type="button"
                  onClick={() => apiCall('/api/mafia/skip-discuss', 'POST', { room_id: roomId }).then(() => fetchRoomState(roomId))}
                  className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-amber-600"
                >
                  ⏩ Ovoz berishga
                </button>
              )}
            </div>

            {status === 'day_discuss' && me?.alive && (
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {alivePlayers.filter((p) => p.id !== me.id).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => apiCall('/api/mafia/suspect', 'POST', { room_id: roomId, target: me.suspectTarget === p.id ? '' : p.id }).then(() => fetchRoomState(roomId))}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap border ${
                      me.suspectTarget === p.id ? 'bg-amber-600 border-amber-300' : 'bg-slate-900/70 border-white/15'
                    }`}
                  >
                    👀 {p.name}
                  </button>
                ))}
              </div>
            )}

            <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1 text-xs">
              {chat.filter((m) => m.channel === chatChannel).length === 0 ? (
                <p className="text-slate-400 text-center py-3">Xabarlar yo'q</p>
              ) : (
                chat.filter((m) => m.channel === chatChannel).map((m) => (
                  <div key={m.id} className="bg-slate-900/80 border border-white/5 rounded-xl px-3 py-1.5">
                    <span className="font-bold text-sky-300">{m.avatar} {m.name}: </span>
                    <span className="text-slate-100">{m.text}</span>
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={sendChat} className="flex gap-2">
              <input
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Xabar yozing..."
                className="flex-1 px-3 py-2 rounded-xl bg-slate-900/80 border border-white/15 text-xs outline-none focus:border-sky-400"
              />
              <button type="submit" className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500">
                <Send size={14} />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
