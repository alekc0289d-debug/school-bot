import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Flame, Gift, HelpCircle, Lock, Sparkles, Trophy, Calculator, Type,
} from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');

const TABS = [
  { id: 'gift', label: '🎁 Sovg‘a' },
  { id: 'math', label: '🔢 Hisob' },
  { id: 'words', label: '🔤 So‘zlar' },
  { id: 'riddles', label: '🧩 Topishmoq' },
  { id: 'top', label: '🏆 Top' },
];

function shuffleStr(word) {
  const arr = word.split('');
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.join('') === word && arr.length > 1 ? arr.reverse() : arr;
}

function makeMathQ() {
  const ops = ['+', '-', '×'];
  const op = ops[Math.floor(Math.random() * ops.length)];
  let a = 5 + Math.floor(Math.random() * 25);
  let b = 3 + Math.floor(Math.random() * 18);
  if (op === '×') {
    a = 2 + Math.floor(Math.random() * 11);
    b = 2 + Math.floor(Math.random() * 11);
  }
  if (op === '-' && b > a) [a, b] = [b, a];
  const ans = op === '+' ? a + b : op === '-' ? a - b : a * b;
  const opts = new Set([ans]);
  while (opts.size < 4) {
    const delta = Math.floor(Math.random() * 9) - 4;
    if (delta !== 0 && ans + delta >= 0) opts.add(ans + delta);
  }
  const shuffled = Array.from(opts).sort(() => Math.random() - 0.5);
  return { text: `${a} ${op} ${b} = ?`, ans, options: shuffled };
}

export default function TatilApp() {
  usePageTitle('☃️ Qishki Ta’til');

  const [initData, setInitData] = useState('');
  const [stage, setStage] = useState('loading');
  const [tab, setTab] = useState('gift');
  const [data, setData] = useState(null);
  const [errMsg, setErrMsg] = useState('');
  const [giftResult, setGiftResult] = useState(null);
  const [busy, setBusy] = useState(false);

  // Math Sprint state
  const [mathActive, setMathActive] = useState(false);
  const [mathSec, setMathSec] = useState(45);
  const [mathScore, setMathScore] = useState(0);
  const [mathCombo, setMathCombo] = useState(0);
  const [mathQ, setMathQ] = useState(makeMathQ);
  const [mathMsg, setMathMsg] = useState('');

  // Word Scramble state
  const [wordIdx, setWordIdx] = useState(0);
  const [pickedLetters, setPickedLetters] = useState([]);
  const [wordMsg, setWordMsg] = useState('');

  // Riddle state
  const [riddleMsg, setRiddleMsg] = useState({});

  const loadState = useCallback(async (dStr) => {
    try {
      const res = await fetch(`${API_URL}/api/tatil/state`, {
        headers: { 'X-Telegram-Init-Data': dStr },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.detail || 'Xatolik');
      setData(json);
      setStage('ready');
    } catch (e) {
      setErrMsg(e.message);
      setStage('outside');
    }
  }, []);

  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    if (!tg || !tg.initData) {
      setStage('outside');
      return;
    }
    tg.ready();
    tg.expand();
    setInitData(tg.initData);
    loadState(tg.initData);
  }, [loadState]);

  // Math Sprint timer
  useEffect(() => {
    if (!mathActive) return;
    if (mathSec <= 0) {
      setMathActive(false);
      fetch(`${API_URL}/api/tatil/score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Telegram-Init-Data': initData },
        body: JSON.stringify({ game: 'math', score: mathScore }),
      })
        .then((r) => r.json())
        .then((res) => {
          setMathMsg(res.message || `Natija: ${mathScore}`);
          loadState(initData);
        })
        .catch(() => {});
      return;
    }
    const id = setTimeout(() => setMathSec((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [mathActive, mathSec, mathScore, initData, loadState]);

  const openDailyGift = async () => {
    if (busy || data?.todayClaimed) return;
    setBusy(true);
    try {
      const res = await fetch(`${API_URL}/api/tatil/daily-box`, {
        method: 'POST',
        headers: { 'X-Telegram-Init-Data': initData },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.detail || 'Xato');
      setGiftResult(json);
      await loadState(initData);
    } catch (e) {
      setErrMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  const words = data?.words || [];
  const currentWordObj = words[wordIdx] || null;
  const scrambledLetters = useMemo(
    () => (currentWordObj ? shuffleStr(currentWordObj.word) : []),
    [currentWordObj]
  );

  const pickLetter = async (tileIdx) => {
    if (!currentWordObj || pickedLetters.includes(tileIdx)) return;
    const nextPicked = [...pickedLetters, tileIdx];
    setPickedLetters(nextPicked);

    if (nextPicked.length === scrambledLetters.length) {
      const formed = nextPicked.map((i) => scrambledLetters[i]).join('');
      if (formed === currentWordObj.word) {
        setWordMsg('✅ Barakalla! To‘g‘ri topdingiz!');
        try {
          await fetch(`${API_URL}/api/tatil/score`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Telegram-Init-Data': initData },
            body: JSON.stringify({ game: 'word', item_id: currentWordObj.id }),
          });
          await loadState(initData);
        } catch { /* ignore */ }
        setTimeout(() => {
          setWordMsg('');
          setPickedLetters([]);
          setWordIdx((i) => (i + 1) % words.length);
        }, 1000);
      } else {
        setWordMsg('❌ Xato, qaytadan urinib ko‘ring!');
        setTimeout(() => {
          setWordMsg('');
          setPickedLetters([]);
        }, 700);
      }
    }
  };

  const answerRiddle = async (rid, idx) => {
    try {
      const res = await fetch(`${API_URL}/api/tatil/score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Telegram-Init-Data': initData },
        body: JSON.stringify({ game: 'riddle', item_id: rid, answer: idx }),
      });
      const json = await res.json();
      setRiddleMsg((p) => ({ ...p, [rid]: json.message }));
      if (json.correct) loadState(initData);
    } catch { /* ignore */ }
  };

  if (stage === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="w-12 h-12 border-4 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (stage === 'outside' || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center p-5">
        <div className="frost-card rounded-2xl p-6 max-w-sm text-center">
          <Lock size={40} className="mx-auto text-sky-600 mb-3" />
          <h1 className="text-lg font-bold text-slate-800 mb-2">Qishki Ta'til Lageri</h1>
          <p className="text-sm text-slate-600">{errMsg || 'Botdagi «☃️ Ta’til O’yinlari» tugmasidan oching.'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-12 px-3.5 pt-4">
      <div className="max-w-md mx-auto space-y-4">
        <div className="winter-aurora rounded-3xl p-5 text-white shadow-xl anim-pop">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold bg-white/15 px-3 py-1 rounded-full">
              ☃️ Qishki Ta'til Lageri
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-extrabold bg-orange-500/30 px-2.5 py-1 rounded-full">
              <Flame size={14} className="text-amber-300" /> {data.streak} kun
            </span>
          </div>
          <h1 className="text-xl font-black mt-3">{data.fullName}</h1>
          <p className="text-sm text-sky-100 mt-1">
            💰 Ta'til ballingiz: <strong className="text-amber-200 text-lg">{data.totalPoints}</strong>
          </p>
        </div>

        <div className="flex gap-1 overflow-x-auto bg-white/85 backdrop-blur p-1.5 rounded-2xl border border-sky-200">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex-1 py-2 px-2 rounded-xl text-[11px] font-bold whitespace-nowrap transition ${
                tab === t.id ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow' : 'text-slate-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'gift' && (
          <div className="frost-card rounded-3xl p-6 text-center space-y-4 anim-pop">
            <div className="text-6xl animate-float-slow">{data.todayClaimed ? '🎊' : '🎁'}</div>
            <h2 className="text-xl font-extrabold text-slate-800">
              {data.todayClaimed ? "Bugungi sovg'a olingan!" : "Kunlik Qishki Sovg'a"}
            </h2>
            {giftResult ? (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-emerald-900 space-y-1">
                <p className="text-2xl font-black">+{giftResult.gained} ball 🎉</p>
                <p className="text-xs font-semibold">{giftResult.wish}</p>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Har kuni ta'til sandig'ini oching — ketma-ket kunlar ko'paygan sari bonus ham oshadi!
              </p>
            )}
            <button
              type="button"
              disabled={data.todayClaimed || busy}
              onClick={openDailyGift}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-extrabold text-sm shadow-lg disabled:opacity-45"
            >
              {data.todayClaimed ? '✅ Ertaga yana keling' : "🎁 Sandiqni ochish"}
            </button>
          </div>
        )}

        {tab === 'math' && (
          <div className="frost-card rounded-3xl p-5 space-y-4 text-center anim-pop">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-sky-700">🏆 Rekord: {data.bestMath}</span>
              <span className="px-2.5 py-1 rounded-full bg-slate-900 text-white">⏱️ {mathSec}s</span>
            </div>

            {!mathActive ? (
              <div className="space-y-3 py-3">
                <Calculator size={42} className="mx-auto text-sky-600" />
                <h2 className="text-lg font-extrabold text-slate-800">45 soniyalik Tezkor Hisob</h2>
                {mathMsg && <p className="text-sm font-bold text-emerald-600">{mathMsg}</p>}
                <button
                  type="button"
                  onClick={() => { setMathScore(0); setMathCombo(0); setMathSec(45); setMathMsg(''); setMathQ(makeMathQ()); setMathActive(true); }}
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-sky-500 to-blue-600 text-white font-black text-sm shadow-lg"
                >
                  🚀 Boshlash
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="text-xs font-bold text-orange-600">
                  Ball: {mathScore} {mathCombo >= 2 && `· 🔥 Combo x${Math.min(3, 1 + Math.floor(mathCombo / 3))}`}
                </div>
                <div className="text-3xl font-black text-slate-800 py-4 bg-sky-50 rounded-2xl border border-sky-200">
                  {mathQ.text}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {mathQ.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        if (opt === mathQ.ans) {
                          const c = mathCombo + 1;
                          setMathCombo(c);
                          setMathScore((s) => s + 10 * Math.min(3, 1 + Math.floor(c / 3)));
                        } else {
                          setMathCombo(0);
                        }
                        setMathQ(makeMathQ());
                      }}
                      className="py-3.5 rounded-2xl bg-white hover:bg-sky-50 border border-sky-200 text-lg font-black text-slate-800 shadow-sm active:scale-95 transition"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'words' && currentWordObj && (
          <div className="frost-card rounded-3xl p-5 space-y-4 text-center anim-pop">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span><Type size={14} className="inline mr-1" /> So'z {wordIdx + 1}/{words.length}</span>
              <span>✅ Topilgan: {data.solvedWords?.length || 0}</span>
            </div>

            <p className="text-xs bg-sky-50 border border-sky-200 rounded-xl p-3 text-sky-900 font-semibold">
              💡 Maslahat: {currentWordObj.hint}
            </p>

            <div className="flex justify-center flex-wrap gap-1.5 min-h-[42px] p-2 bg-slate-100 rounded-2xl">
              {pickedLetters.map((i, idx) => (
                <span key={idx} className="w-9 h-9 rounded-xl bg-sky-600 text-white font-black flex items-center justify-center">
                  {scrambledLetters[i]}
                </span>
              ))}
            </div>

            {wordMsg && <p className="text-xs font-bold text-sky-700">{wordMsg}</p>}

            <div className="flex justify-center flex-wrap gap-2">
              {scrambledLetters.map((ch, idx) => {
                const used = pickedLetters.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={used}
                    onClick={() => pickLetter(idx)}
                    className={`w-10 h-10 rounded-xl font-black text-base transition ${
                      used ? 'bg-slate-200 text-slate-400' : 'bg-white border border-sky-300 text-slate-800 shadow hover:bg-sky-50'
                    }`}
                  >
                    {ch}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2">
              <button type="button" onClick={() => setPickedLetters([])} className="flex-1 py-2 rounded-xl bg-slate-100 text-xs font-bold text-slate-700">
                🔄 Tozalash
              </button>
              <button type="button" onClick={() => { setPickedLetters([]); setWordIdx((i) => (i + 1) % words.length); }} className="flex-1 py-2 rounded-xl bg-sky-100 text-xs font-bold text-sky-800">
                Keyingi →
              </button>
            </div>
          </div>
        )}

        {tab === 'riddles' && (
          <div className="space-y-3 anim-pop">
            {(data.riddles || []).map((r) => {
              const solved = (data.solvedRiddles || []).includes(r.id);
              return (
                <div key={r.id} className="frost-card rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold text-slate-800">🧩 {r.q}</p>
                    {solved && <span className="text-xs shrink-0">✅</span>}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {r.options.map((opt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => answerRiddle(r.id, idx)}
                        className="py-2 px-2.5 rounded-xl bg-white hover:bg-sky-50 border border-sky-200 text-xs font-semibold text-slate-700 text-left"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {riddleMsg[r.id] && <p className="text-[11px] font-bold text-sky-700">{riddleMsg[r.id]}</p>}
                </div>
              );
            })}
          </div>
        )}

        {tab === 'top' && (
          <div className="frost-card rounded-2xl p-4 space-y-2 anim-pop">
            <h2 className="text-xs font-extrabold uppercase text-slate-500 flex items-center gap-1.5">
              <Trophy size={15} className="text-amber-500" /> Sinf Ta'til Peshqadamlari
            </h2>
            {(data.leaderboard || []).length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">Hali natijalar yo'q</p>
            ) : (
              data.leaderboard.map((row, i) => (
                <div key={row.id} className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-sky-100 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-6 text-center font-bold">{i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`}</span>
                    <div>
                      <p className="font-bold text-slate-800">{row.name}</p>
                      <p className="text-[10px] text-slate-400">🔥 {row.streak} kun · 🔢 {row.bestMath}</p>
                    </div>
                  </div>
                  <span className="font-extrabold text-sky-700">{row.points} ball</span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
  }
