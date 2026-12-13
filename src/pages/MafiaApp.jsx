import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock, Copy, Crown, Eye, Flame, Ghost, Lock, Moon, Send,
  Shield, Skull, Sparkles, Sun, Swords, Users, Volume2, VolumeX,
} from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');

const AVATARS = ['🐺', '🦊', '🦉', '🐻‍❄️', '🦅', '🐈‍⬛', '🦁', '🎭', '🎩', '🧙‍♂️'];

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
      else if (kind === 'click') { tone(680, 0, 0.05, 0.05, 'square'); }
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

  // Entry form
  const [nick, setNick] = useState('');
  const [avatar, setAvatar] = useState('🐺');
  const [joinCode, setJoinCode] = useState('');

  // In-game controls
  const [peeking, setPeeking] = useState(false);
  const [selectedTargets, setSelectedTargets] = useState([]);
  const [komissarKind, setKomissarKind] = useState('check'); // check | shoot
  const [chatText, setChatText] = useState('');
  const [chatChannel, setChatChannel] = useState('public');
  const [busy, setBusy] = useState(false);

  const prevStatusRef = useRef('');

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
      prevStatusRef.current = data.status;
    }

    // Avtomatik chat kanali tanlash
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

  // Jonli polling (har 1.5 soniyada)
  useEffect(() => {
    if (stage !== 'room' || !roomId || !initData) return;
    const id = setInterval(() => {
      fetchRoomState(roomId).catch(() => {});
    }, 1500);
    return () => clearInterval(id);
  }, [stage, roomId, initData, fetchRoomState]);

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

  const maxNightTargets = useMemo(() => {
    const ev = room?.event?.id;
    const role = room?.me?.role;
    if (role === 'doktor' && ev === 'full_moon') return 2;
    if (role === 'komissar' && komissarKind === 'check' && ev === 'aurora') return 2;
    return 1;
  }, [room?.event?.id, room?.me?.role, komissarKind]);

  const toggleNightTarget = (pid) => {
    setSelectedTargets((prev) => {
      if (prev.includes(pid)) return prev.filter((x) => x !== pid);
      if (maxNightTargets === 1) return [pid];
      return [...prev, pid].slice(-maxNightTargets);
    });
  };

  /* ===================== LOADING / OUTSIDE ===================== */
  if (stage === 'loading') {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-sky-400 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-bold text-sky-200">🕵️‍♂️ Qishki Mafia yuklanmoqda...</p>
        </div>
      </div>
    );
  }

  if (stage === 'outside') {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-5">
        <div className="bg-slate-900 border border-sky-800/60 rounded-3xl p-7 max-w-sm text-center">
          <Lock size={40} className="mx-auto text-sky-400 mb-3" />
          <h1 className="text-xl font-extrabold mb-2">Qishki Mafia Arena</h1>
          <p className="text-sm text-slate-300">
            Botdagi <b>/mafia</b> buyrug'i orqali Telegram ichidan oching (ro'yxatdan o'tish shart emas!).
          </p>
        </div>
      </div>
    );
  }

  /* ===================== ENTRY (Yangi xona / Kod) ===================== */
  if (stage === 'entry') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-950 via-sky-950 to-indigo-950 text-white p-4 pb-10">
        <div className="max-w-md mx-auto space-y-4 pt-3">
          <div className="rounded-3xl p-6 bg-gradient-to-br from-sky-600/30 to-indigo-600/30 border border-sky-400/30 text-center">
            <div className="text-5xl mb-2 animate-float-slow">🕵️‍♂️❄️</div>
            <h1 className="text-2xl font-black">Qishki Mafia</h1>
            <p className="text-xs text-sky-200 mt-1">
              Sirli shaharcha · Ro'yxatdan o'tishsiz hamma o'ynay oladi!
            </p>
          </div>

          {errMsg && (
            <div className="bg-red-950/70 border border-red-400/50 text-red-200 text-xs p-3 rounded-xl font-semibold">
              ⚠️ {errMsg}
            </div>
          )}

          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 space-y-4">
            <div>
              <label className="block text-xs font-bold text-sky-300 mb-1.5">O'yindagi ismingiz</label>
              <input
                value={nick}
                onChange={(e) => setNick(e.target.value)}
                maxLength={24}
                placeholder="Ismingiz"
                className="w-full px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm outline-none focus:border-sky-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-sky-300 mb-2">Personaj</label>
              <div className="grid grid-cols-5 gap-2">
                {AVATARS.map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => { play('click'); setAvatar(a); }}
                    className={`py-2 rounded-xl text-2xl transition ${
                      avatar === a ? 'bg-sky-500 scale-105 shadow-lg' : 'bg-slate-800 hover:bg-slate-700'
                    }`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleCreateRoom}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 font-black text-sm shadow-lg shadow-sky-500/25 hover:brightness-110 transition"
            >
              🏠 Yangi xona ochish
            </button>

            <form onSubmit={handleJoinRoom} className="pt-3 border-t border-slate-800 flex gap-2">
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Kod (masalan: MF4821)"
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm font-mono uppercase outline-none"
              />
              <button
                type="submit"
                disabled={busy || !joinCode.trim()}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-sm"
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
  const { status, me, players, secondsLeft, event, lastMorning, clues, chat, privateLogs } = room;
  const isNight = status === 'night';
  const isGhost = me && !me.alive && status !== 'finished';
  const alivePlayers = players.filter((p) => p.alive);
  const myRole = me?.role || '';

  return (
    <div
      className={`min-h-screen pb-10 transition-colors duration-700 ${
        isNight
          ? 'bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-950 text-white'
          : 'bg-gradient-to-b from-sky-900 via-slate-900 to-slate-950 text-white'
      }`}
    >
      <div className="max-w-md mx-auto px-3.5 pt-3 space-y-3">
        {/* TOP BAR */}
        <div className="bg-slate-900/80 backdrop-blur border border-white/10 rounded-2xl px-3.5 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isNight ? <Moon size={18} className="text-indigo-300" /> : <Sun size={18} className="text-amber-300" />}
            <div>
              <p className="text-xs font-extrabold">
                {status === 'lobby' && `Lobby · Kod: ${roomId}`}
                {status === 'role_reveal' && '🎭 Rollar tarqatildi'}
                {status === 'night' && `🌙 ${room.round}-Tun`}
                {status === 'day_discuss' && `☀️ ${room.round}-Kun · Muhokama`}
                {status === 'day_vote' && `⚖️ ${room.round}-Kun · Ovoz berish`}
                {status === 'lynch_confirm' && '⚖️ Yakuniy hukm'}
                {status === 'avenger_shot' && '💣 Qasoskor o‘qi!'}
                {status === 'finished' && '🏆 O‘yin yakunlandi'}
              </p>
              <p className="text-[10px] text-sky-300">
                Tirik: {alivePlayers.length}/{players.length} {isGhost && '· 👻 Arvoh rejimi'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {secondsLeft > 0 && (
              <span className={`px-2.5 py-1 rounded-xl text-xs font-black inline-flex items-center gap-1 ${secondsLeft <= 7 ? 'bg-red-600 animate-pulse' : 'bg-sky-600'}`}>
                <Clock size={13} /> {secondsLeft}s
              </span>
            )}
            <button type="button" onClick={toggleSound} className="p-2 rounded-xl bg-white/10">
              {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
          </div>
        </div>

        {errMsg && (
          <div className="bg-red-950/80 border border-red-400/50 text-red-200 text-xs p-2.5 rounded-xl">
            ⚠️ {errMsg}
          </div>
        )}

        {/* LOBBY */}
        {status === 'lobby' && (
          <div className="space-y-3">
            <div className="bg-gradient-to-r from-sky-600/30 to-indigo-600/30 border border-sky-400/30 rounded-2xl p-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] text-sky-200">Xona kodi (do'stlarga yuboring)</p>
                <p className="text-2xl font-black font-mono tracking-widest">{roomId}</p>
              </div>
              <button type="button" onClick={copyCode} className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold inline-flex items-center gap-1">
                <Copy size={14} /> Nusxalash
              </button>
            </div>

            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-2.5">
              <div className="flex justify-between items-center">
                <span className="text-xs font-extrabold text-sky-300 uppercase flex items-center gap-1.5">
                  <Users size={14} /> O'yinchilar ({players.length}/16)
                </span>
                <span className="text-[11px] text-slate-400">Kamida 4 kishi</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {players.map((p) => (
                  <div key={p.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/90 border border-slate-700/70 text-xs">
                    <span className="flex items-center gap-1.5 truncate font-semibold">
                      <span className="text-lg">{p.avatar}</span>
                      <span className="truncate">{p.name}</span>
                      {p.isHost && <Crown size={12} className="text-amber-400 shrink-0" />}
                    </span>
                    <span>{p.ready ? '✅' : '⏳'}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => apiCall('/api/mafia/join', 'POST', { room_id: roomId, ready: !me?.ready }).then(() => fetchRoomState(roomId))}
                className={`flex-1 py-3 rounded-2xl font-bold text-sm transition ${me?.ready ? 'bg-emerald-600' : 'bg-slate-800 border border-slate-700'}`}
              >
                {me?.ready ? '✅ Tayyorman' : 'Tayyor bo‘lish'}
              </button>
              {me?.isHost && (
                <button
                  type="button"
                  disabled={players.length < 4 || busy}
                  onClick={() => apiCall('/api/mafia/start', 'POST', { room_id: roomId }).then(() => fetchRoomState(roomId)).catch((e) => setErrMsg(e.message))}
                  className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 font-black text-sm disabled:opacity-40"
                >
                  🚀 Boshlash ({players.length}/4+)
                </button>
              )}
            </div>
          </div>
        )}

        {/* BOSIB TURIB KO'RILADIGAN MAXFIY ROL KARTASI */}
        {status !== 'lobby' && status !== 'finished' && me?.roleInfo && (
          <div
            onMouseDown={() => setPeeking(true)}
            onMouseUp={() => setPeeking(false)}
            onMouseLeave={() => setPeeking(false)}
            onTouchStart={() => setPeeking(true)}
            onTouchEnd={() => setPeeking(false)}
            onTouchCancel={() => setPeeking(false)}
            className="select-none cursor-pointer rounded-2xl p-4 border border-sky-400/30 bg-slate-900/90 text-center transition"
          >
            {peeking || status === 'role_reveal' || isGhost ? (
              <div className="anim-pop">
                <p className="text-[10px] uppercase tracking-widest text-sky-300 font-bold">Sizning rolingiz</p>
                <p className="text-lg font-black mt-0.5">{me.roleInfo.title}</p>
                <p className="text-xs text-slate-300 mt-1">{me.roleInfo.desc}</p>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-2 py-1 text-xs font-bold text-sky-200">
                <Eye size={16} /> Rolni ko'rish uchun bosib turing (yashirin)
              </div>
            )}
          </div>
        )}

        {/* QISHKI HODISA + TONG YANGILIKLARI + MUZLI IZ */}
        {status !== 'lobby' && event?.id && event.id !== 'normal' && (
          <div className="bg-indigo-900/50 border border-indigo-400/40 rounded-xl p-2.5 text-xs text-indigo-100 flex items-center gap-2">
            <Sparkles size={16} className="text-cyan-300 shrink-0" />
            <span><b>{event.title}:</b> {event.desc}</span>
          </div>
        )}

        {lastMorning && status === 'day_discuss' && (
          <div className="bg-slate-900/90 border border-amber-400/30 rounded-2xl p-3.5 space-y-1.5 text-xs">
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
              <p className="bg-sky-950/70 border border-sky-500/30 rounded-xl p-2 text-cyan-200 font-semibold">
                {lastMorning.clue}
              </p>
            )}
          </div>
        )}

        {/* TUNGI HARAKATLAR */}
        {status === 'night' && me?.alive && ['don', 'mafia', 'komissar', 'doktor', 'saboteur', 'maniak'].includes(myRole) && (
          <div className="bg-slate-900/95 border border-indigo-500/40 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-extrabold text-indigo-300 uppercase">
                {me.nightSubmitted ? '✅ Harakat yuborildi' : '🌙 Tungi nishonni tanlang'}
              </p>
              {myRole === 'komissar' && !me.bulletUsed && (
                <div className="flex gap-1">
                  <button type="button" onClick={() => setKomissarKind('check')} className={`px-2 py-1 rounded-lg text-[10px] font-bold ${komissarKind === 'check' ? 'bg-sky-600' : 'bg-slate-800'}`}>🔍 Tekshirish</button>
                  <button type="button" onClick={() => setKomissarKind('shoot')} className={`px-2 py-1 rounded-lg text-[10px] font-bold ${komissarKind === 'shoot' ? 'bg-red-600' : 'bg-slate-800'}`}>🔫 O‘q (1)</button>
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
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => toggleNightTarget(p.id)}
                          className={`p-2.5 rounded-xl border text-left text-xs font-bold flex items-center gap-2 transition ${
                            picked ? 'bg-indigo-600 border-indigo-300' : 'bg-slate-800 border-slate-700'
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
          <div className="bg-slate-900/95 border border-amber-400/40 rounded-2xl p-4 space-y-2.5">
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
                    className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between ${votedMe ? 'bg-amber-600 border-amber-300' : 'bg-slate-800 border-slate-700'}`}
                  >
                    <span className="truncate">{p.avatar} {p.name}</span>
                    {voteCount > 0 && <span className="px-1.5 py-0.5 rounded bg-black/30 text-[10px]">{voteCount}</span>}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => apiCall('/api/mafia/vote', 'POST', { room_id: roomId, target: 'skip' }).then(() => fetchRoomState(roomId))}
              className={`w-full py-2 rounded-xl text-xs font-bold ${me.votedTarget === 'skip' ? 'bg-sky-600' : 'bg-slate-800'}`}
            >
              ⏭ Hech kim (O‘tkazib yuborish)
            </button>
          </div>
        )}

        {/* YAKUNIY HUKM */}
        {status === 'lynch_confirm' && (
          <div className="bg-red-950/70 border border-red-400/50 rounded-2xl p-4 text-center space-y-3">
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
            <p className="text-sm font-black text-red-200 text-center">💣 Siz Qasoskorsiz! O‘zingiz bilan 1 kishini olib keting:</p>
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
          <div className="bg-slate-900/95 border border-amber-400/40 rounded-3xl p-5 space-y-3 text-center">
            <Crown size={40} className="mx-auto text-amber-400" />
            <h2 className="text-xl font-black">
              {room.winner === 'town' && '🔵 Tinch aholi g‘alaba qozondi!'}
              {room.winner === 'mafia' && '🔴 Mafiya g‘alaba qozondi!'}
              {room.winner === 'maniak' && '🟣 Qishki Maniak g‘alaba qozondi!'}
            </h2>
            <div className="space-y-1.5 text-left">
              {players.map((p) => (
                <div key={p.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800 text-xs">
                  <div className="flex items-center gap-2">
                    <span>{p.alive ? '✨' : '💀'}</span>
                    <span className="text-lg">{p.avatar}</span>
                    <div>
                      <p className="font-bold">{p.name}</p>
                      <p className="text-[10px] text-sky-300">{p.roleTitle}</p>
                    </div>
                  </div>
                  {p.id !== me?.id ? (
                    <button
                      type="button"
                      onClick={() => apiCall('/api/mafia/mvp', 'POST', { room_id: roomId, target: p.id }).then(() => fetchRoomState(roomId))}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold ${me?.mvpVote === p.id ? 'bg-amber-500 text-black' : 'bg-slate-700'}`}
                    >
                      ⭐️ MVP ({p.mvpVotes})
                    </button>
                  ) : (
                    <span className="text-[10px] text-amber-300 font-bold">⭐️ {p.mvpVotes}</span>
                  )}
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => apiCall('/api/mafia/restart', 'POST', { room_id: roomId }).then(() => fetchRoomState(roomId))}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 font-black text-sm"
            >
              🔄 Yana o'ynash
            </button>
          </div>
        )}

        {/* SHAXSIY TEKSHIRUV LOGLARI */}
        {privateLogs?.length > 0 && status !== 'lobby' && (
          <div className="bg-slate-900/90 border border-sky-700/50 rounded-2xl p-3 text-xs space-y-1">
            {privateLogs.slice(-3).map((l, i) => (
              <p key={i} className="text-sky-200">{l}</p>
            ))}
          </div>
        )}

        {/* MUHOKAMA + GUMON + ARVOH / MAFIYA CHATI */}
        {status !== 'lobby' && (
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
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
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap border ${
                      me.suspectTarget === p.id ? 'bg-amber-600 border-amber-300' : 'bg-slate-800 border-slate-700'
                    }`}
                  >
                    👀 {p.name}
                  </button>
                ))}
              </div>
            )}

            <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1 text-xs">
              {chat.filter((m) => m.channel === chatChannel).length === 0 ? (
                <p className="text-slate-500 text-center py-3">Xabarlar yo'q</p>
              ) : (
                chat.filter((m) => m.channel === chatChannel).map((m) => (
                  <div key={m.id} className="bg-slate-800/80 rounded-xl px-2.5 py-1.5">
                    <span className="font-bold text-sky-300">{m.avatar} {m.name}: </span>
                    <span className="text-slate-100">{m.text}</span>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={sendChat} className="flex gap-2">
              <input
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Xabar yozing..."
                className="flex-1 px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs outline-none"
              />
              <button type="submit" className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500">
                <Send size={14} />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
