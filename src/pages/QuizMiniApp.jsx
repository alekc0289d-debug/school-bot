import { useEffect, useRef, useState, useCallback } from 'react';
import { ShieldAlert, Clock, CheckCircle2, Lock, Trophy } from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');

/**
 * Matnni nusxalash va DOM-scrapingdan himoyalash uchun <canvas> ichiga chizadi.
 */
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

    const width = Math.max(container.clientWidth || 280, 220);
    const padX = 12;
    const padY = 10;
    const lineHeight = Math.round(fontSize * 1.42);
    const ctx = canvas.getContext('2d');
    const fontStr = `${fontWeight} ${fontSize}px Inter, -apple-system, BlinkMacSystemFont, sans-serif`;
    ctx.font = fontStr;

    const maxTextWidth = width - padX * 2;
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let current = '';

    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width <= maxTextWidth) {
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
      // Yengil anti-OCR chiziqlar va suv belgisi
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
      ctx.rotate(-0.18);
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

export default function QuizMiniApp() {
  usePageTitle('Himoyalangan Test');

  const [initData, setInitData] = useState('');
  const [stage, setStage] = useState('loading'); // loading | outside | menu | quiz | result | violation
  const [topics, setTopics] = useState([]);
  const [bestByTopic, setBestByTopic] = useState({});
  const [studentName, setStudentName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Faol test holati
  const [session, setSession] = useState(null);
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [timeLeft, setTimeLeft] = useState(20);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [violationReason, setViolationReason] = useState('');

  const sessionRef = useRef(null);
  const stageRef = useRef(stage);
  const baseSizeRef = useRef({ w: window.innerWidth, h: window.innerHeight });

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  // Telegram WebApp ni sozlash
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

    fetch(`${API_URL}/api/quiz/topics`, {
      headers: { 'X-Telegram-Init-Data': tg.initData },
    })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.detail || 'Xatolik');
        setTopics(data.topics || []);
        setBestByTopic(data.bestByTopic || {});
        setStudentName(data.fullName || '');
        setStage('menu');
      })
      .catch((err) => {
        setErrorMsg(err.message || "Ma'lumot yuklanmadi");
        setStage('outside');
      });
  }, []);

  const triggerViolation = useCallback(
    async (reason) => {
      if (stageRef.current !== 'quiz') return;
      stageRef.current = 'violation';
      setStage('violation');
      setViolationReason(reason);

      const curSession = sessionRef.current;
      if (curSession?.session_id && initData) {
        try {
          await fetch(`${API_URL}/api/quiz/violation`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Telegram-Init-Data': initData,
            },
            body: JSON.stringify({
              session_id: curSession.session_id,
              reason,
            }),
          });
        } catch {
          // ignore
        }
      }
    },
    [initData]
  );

  // ============================================================
  // QAT'IY ANTI-CHEAT NAZORATI (Copy, Blur, App-switch, Split-screen)
  // ============================================================
  useEffect(() => {
    if (stage !== 'quiz') return;

    baseSizeRef.current = { w: window.innerWidth, h: window.innerHeight };

    const blockEvent = (e) => {
      e.preventDefault();
      e.stopPropagation();
      return false;
    };

    const onVisibility = () => {
      if (document.hidden) {
        triggerViolation("Ilovadan chiqish yoki oynani yashirish aniqlandi");
      }
    };

    const onBlur = () => {
      triggerViolation("Ekran fokusi yo'qoldi (boshqa ilova yoki AI oynasi ochildi)");
    };

    const onKeyDown = (e) => {
      const k = (e.key || '').toLowerCase();
      if (k === 'printscreen') {
        e.preventDefault();
        triggerViolation('Skrinshot tugmasi bosildi');
        return;
      }
      if (
        k === 'f12' ||
        ((e.ctrlKey || e.metaKey) && ['c', 'x', 'v', 'u', 's', 'p', 'a'].includes(k)) ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c', 's'].includes(k))
      ) {
        e.preventDefault();
      }
    };

    const onResize = () => {
      const bw = baseSizeRef.current.w;
      const bh = baseSizeRef.current.h;
      const wRatio = window.innerWidth / Math.max(bw, 1);
      const hRatio = window.innerHeight / Math.max(bh, 1);
      if (wRatio < 0.78 || hRatio < 0.62) {
        triggerViolation("Ekranni bo'lish (Split-screen / suzuvchi oyna) aniqlandi");
      }
    };

    const tg = window.Telegram?.WebApp;
    const onTgDeactivated = () => {
      triggerViolation("Telegram oynasi faolsizlantirildi (boshqa ilova/AI ochildi)");
    };

    document.addEventListener('copy', blockEvent);
    document.addEventListener('cut', blockEvent);
    document.addEventListener('paste', blockEvent);
    document.addEventListener('contextmenu', blockEvent);
    document.addEventListener('selectstart', blockEvent);
    document.addEventListener('dragstart', blockEvent);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    if (tg && typeof tg.onEvent === 'function') {
      tg.onEvent('deactivated', onTgDeactivated);
    }

    return () => {
      document.removeEventListener('copy', blockEvent);
      document.removeEventListener('cut', blockEvent);
      document.removeEventListener('paste', blockEvent);
      document.removeEventListener('contextmenu', blockEvent);
      document.removeEventListener('selectstart', blockEvent);
      document.removeEventListener('dragstart', blockEvent);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      if (tg && typeof tg.offEvent === 'function') {
        tg.offEvent('deactivated', onTgDeactivated);
      }
    };
  }, [stage, triggerViolation]);

  const submitAll = useCallback(
    async (finalAnswers) => {
      if (!sessionRef.current || submitting) return;
      setSubmitting(true);
      try {
        const res = await fetch(`${API_URL}/api/quiz/submit`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Telegram-Init-Data': initData,
          },
          body: JSON.stringify({
            session_id: sessionRef.current.session_id,
            answers: finalAnswers,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Xatolik');

        setResult(data);
        if (data.bestByTopic) {
          setBestByTopic(data.bestByTopic);
        }
        setStage('result');
      } catch (err) {
        setViolationReason(err.message || 'Yuborishda xatolik');
        setStage('violation');
      } finally {
        setSubmitting(false);
      }
    },
    [initData, submitting]
  );

  // Savol taymeri (20 soniya)
  useEffect(() => {
    if (stage !== 'quiz' || !session) return;
    setTimeLeft(session.per_question_sec || 20);
  }, [stage, qIdx, session]);

  useEffect(() => {
    if (stage !== 'quiz' || !session || submitting) return;
    if (timeLeft <= 0) {
      const nextAnswers = [...answers, -1];
      if (qIdx + 1 < session.questions.length) {
        setAnswers(nextAnswers);
        setQIdx(qIdx + 1);
      } else {
        submitAll(nextAnswers);
      }
      return;
    }
    const id = setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearTimeout(id);
  }, [stage, timeLeft, session, qIdx, answers, submitting, submitAll]);

  const startTopic = async (topicId) => {
    setErrorMsg('');
    try {
      const res = await fetch(`${API_URL}/api/quiz/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Telegram-Init-Data': initData,
        },
        body: JSON.stringify({ topic_id: topicId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Boshlab bo‘lmadi');

      setSession(data);
      setQIdx(0);
      setAnswers([]);
      setResult(null);
      setStage('quiz');
    } catch (err) {
      setErrorMsg(err.message || 'Xatolik');
    }
  };

  const handleChoose = (optIndex) => {
    if (submitting || !session) return;
    const nextAnswers = [...answers, optIndex];
    if (qIdx + 1 < session.questions.length) {
      setAnswers(nextAnswers);
      setQIdx(qIdx + 1);
    } else {
      submitAll(nextAnswers);
    }
  };

  // ============================================================
  // RENDER
  // ============================================================
  if (stage === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-sky-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-600">❄️ Himoyalangan test yuklanmoqda...</p>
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
            Faqat Telegram ichida ochiladi
          </h1>
          <p className="text-sm text-slate-600">
            {errorMsg || "Testlarni ishlash uchun Telegram botdagi «📝 Testlar» tugmasi orqali kiring."}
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
          <p className="text-sm text-red-100 mb-4 leading-relaxed">
            {violationReason || "Test jarayonida taqiqlangan harakat aniqlandi."}
          </p>
          <p className="text-xs text-red-200/80 mb-5">
            Ushbu urinish bekor qilindi va 0 ball qayd etildi.
          </p>
          <button
            onClick={() => setStage('menu')}
            className="w-full py-3 rounded-xl bg-white text-red-900 font-bold text-sm"
          >
            Testlar ro'yxatiga qaytish
          </button>
        </div>
      </div>
    );
  }

  if (stage === 'result' && result) {
    return (
      <div className="min-h-screen p-4 pb-10 flex items-center justify-center">
        <div className="frost-card rounded-2xl p-6 max-w-md w-full anim-pop">
          <div className="text-center mb-5">
            <Trophy size={44} className="mx-auto text-amber-500 mb-2" />
            <h1 className="text-xl font-extrabold text-slate-800">
              {result.topic_title}
            </h1>
            <p className="text-3xl font-black text-sky-600 mt-2">
              {result.correct}/{result.total} ({result.percent}%)
            </p>
            <p className="text-sm font-bold text-emerald-600 mt-1">
              💰 Ball: +{result.points}
            </p>
          </div>

          <div className="space-y-2 mb-6 max-h-64 overflow-y-auto">
            {(result.details || []).map((d, i) => (
              <div
                key={i}
                className={`p-3 rounded-xl text-xs border ${
                  d.is_correct
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                <span className="font-bold">{d.is_correct ? '✅' : '❌'} {i + 1}-savol: </span>
                {d.explain}
              </div>
            ))}
          </div>

          <button
            onClick={() => setStage('menu')}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white font-bold text-sm"
          >
            Boshqa fanlar
          </button>
        </div>
      </div>
    );
  }

  if (stage === 'quiz' && session) {
    const q = session.questions[qIdx];
    const total = session.questions.length;
    const labels = ['A', 'B', 'C', 'D'];
    const watermark = `${studentName || '9-A'} • ${new Date().toLocaleTimeString('uz-UZ')}`;

    return (
      <div
        className="min-h-screen p-4 select-none"
        style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
      >
        <div className="max-w-md mx-auto space-y-4">
          <div className="flex items-center justify-between bg-slate-900 text-white px-4 py-3 rounded-2xl shadow">
            <div className="text-xs font-bold">
              🔒 {session.topic_title} · {qIdx + 1}/{total}
            </div>
            <div
              className={`inline-flex items-center gap-1 text-sm font-extrabold px-2.5 py-1 rounded-lg ${
                timeLeft <= 5 ? 'bg-red-600 animate-pulse' : 'bg-sky-600'
              }`}
            >
              <Clock size={14} /> {timeLeft}s
            </div>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-[11px] text-amber-900 font-semibold text-center">
            ⚠️ Ekrandan chiqish, oyna bo‘lish va AI ishlatish testni darhol bekor qiladi!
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
                disabled={submitting}
                onClick={() => handleChoose(idx)}
                className="w-full text-left bg-white hover:bg-sky-50 active:scale-[0.99] border border-sky-200 rounded-2xl p-2 shadow-sm transition flex items-center gap-2"
              >
                <span className="w-8 h-8 rounded-xl bg-sky-100 text-sky-800 font-extrabold text-sm flex items-center justify-center shrink-0">
                  {labels[idx]}
                </span>
                <div className="flex-1 min-w-0">
                  <ProtectedCanvasText
                    text={opt}
                    watermark=""
                    fontSize={14}
                    fontWeight="600"
                    color="#1e293b"
                    bgColor="#ffffff"
                  />
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // MENU
  const totalQuizPts = Object.values(bestByTopic).reduce(
    (acc, v) => acc + (Number(v?.points) || 0),
    0
  );

  return (
    <div className="min-h-screen p-4 pb-10">
      <div className="max-w-md mx-auto space-y-4">
        <div className="winter-aurora rounded-2xl p-5 text-white shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold bg-white/15 px-2.5 py-1 rounded-full">
              🔒 Himoyalangan Mini App
            </span>
            <span className="text-xs font-bold">💰 {Math.round(totalQuizPts * 10) / 10} ball</span>
          </div>
          <h1 className="text-xl font-extrabold mt-3">
            Salom, {studentName || "O'quvchi"}! ❄️
          </h1>
          <p className="text-xs text-sky-100 mt-1">
            Har bir savolga 20 soniya. Nusxa olish va ilovadan chiqish qat’iyan taqiqlanadi.
          </p>
        </div>

        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3 rounded-xl font-semibold">
            {errorMsg}
          </div>
        )}

        <div className="space-y-2.5">
          {topics.map((tp) => {
            const best = bestByTopic[tp.id];
            return (
              <button
                key={tp.id}
                onClick={() => startTopic(tp.id)}
                className="w-full frost-card frost-card-hover rounded-2xl p-4 flex items-center justify-between text-left"
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{tp.icon}</span>
                  <div>
                    <p className="font-bold text-sm text-slate-800">{tp.title}</p>
                    <p className="text-xs text-slate-500">
                      {tp.count} savol · maks. {tp.max_points} ball
                    </p>
                  </div>
                </div>
                {best ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">
                    <CheckCircle2 size={14} /> {best.percent}%
                  </span>
                ) : (
                  <span className="text-xs font-bold text-sky-600">Boshlash →</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
