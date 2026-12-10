import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Lock,
  RefreshCw,
  Sparkles,
  TrendingUp,
  Trophy,
  Wallet,
} from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');

const TABS = [
  { id: 'grades', label: '📊 Baholar' },
  { id: 'quests', label: '🎯 Topshiriq' },
  { id: 'study', label: '📚 Vazifa/Davomat' },
  { id: 'finance', label: "💰 To'lov" },
];

export default function StudentMiniApp() {
  usePageTitle('❄️ Mening Profilim');

  const [initData, setInitData] = useState('');
  const [stage, setStage] = useState('loading'); // loading | outside | ready
  const [tab, setTab] = useState('grades');
  const [profile, setProfile] = useState(null);
  const [errMsg, setErrMsg] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadProfile = useCallback(async (dataStr) => {
    setRefreshing(true);
    try {
      const res = await fetch(`${API_URL}/api/student/profile`, {
        headers: { 'X-Telegram-Init-Data': dataStr },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Ma'lumot olinmadi");
      setProfile(data);
      setStage('ready');
    } catch (err) {
      setErrMsg(err.message || 'Xatolik');
      setStage('outside');
    } finally {
      setRefreshing(false);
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
    loadProfile(tg.initData);
  }, [loadProfile]);

  if (stage === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-sky-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-bold text-slate-600">
            ❄️ Shaxsiy kabinet yuklanmoqda...
          </p>
        </div>
      </div>
    );
  }

  if (stage === 'outside' || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center p-5">
        <div className="frost-card rounded-2xl p-6 max-w-sm text-center">
          <Lock size={40} className="mx-auto text-sky-600 mb-3" />
          <h1 className="text-lg font-bold text-slate-800 mb-2">
            Shaxsiy Kabinet
          </h1>
          <p className="text-sm text-slate-600">
            {errMsg ||
              "Kabinetni ochish uchun Telegram botdagi «📊 Profilim» tugmasini bosing."}
          </p>
        </div>
      </div>
    );
  }

  const {
    student,
    viewerRole,
    rating,
    rank,
    totalStudents,
    subjectsAvg,
    recentGrades,
    quests,
    homework,
    attendance,
    payment,
    treasury,
  } = profile;

  const genderBadge =
    student.gender === 'female'
      ? '👧'
      : student.gender === 'male'
      ? '👦'
      : '🎓';

  const attSummary = attendance?.summary || {};
  const attRecords = attendance?.records || [];

  return (
    <div className="min-h-screen pb-10 px-3.5 pt-4">
      <div className="max-w-md mx-auto space-y-4">
        {/* Qishki Profil Header */}
        <div className="winter-aurora rounded-3xl p-5 text-white shadow-xl anim-pop">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center text-2xl">
                {genderBadge}
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider bg-white/15 px-2 py-0.5 rounded-full">
                  {viewerRole === 'parent' ? '👪 Ota-ona kabineti' : "🎓 O'quvchi kabineti"} · {student.classId}
                </span>
                <h1 className="text-lg font-extrabold mt-1 leading-tight">
                  {student.fullName}
                </h1>
              </div>
            </div>

            <button
              type="button"
              onClick={() => loadProfile(initData)}
              disabled={refreshing}
              className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition"
              title="Yangilash"
            >
              <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 mt-4">
            <div className="bg-white/15 backdrop-blur rounded-2xl p-2.5 text-center">
              <p className="text-[10px] text-sky-100">Sinfdagi o'rin</p>
              <p className="text-xl font-black">
                #{rank || '—'}
                <span className="text-xs font-normal opacity-80">/{totalStudents}</span>
              </p>
            </div>
            <div className="bg-white/15 backdrop-blur rounded-2xl p-2.5 text-center">
              <p className="text-[10px] text-sky-100">Kompleks ball</p>
              <p className="text-xl font-black text-amber-200">
                {rating?.totalPoints ?? 0}
              </p>
            </div>
            <div className="bg-white/15 backdrop-blur rounded-2xl p-2.5 text-center">
              <p className="text-[10px] text-sky-100">Kunlik o'rtacha</p>
              <p className="text-xl font-black text-emerald-200">
                {rating?.avg ?? 0}
              </p>
            </div>
          </div>
        </div>

        {/* Tablar */}
        <div className="grid grid-cols-4 gap-1.5 bg-white/80 backdrop-blur p-1.5 rounded-2xl border border-sky-200 shadow-sm">
          {TABS.map((tb) => (
            <button
              key={tb.id}
              type="button"
              onClick={() => setTab(tb.id)}
              className={`py-2 px-1 rounded-xl text-[11px] font-bold transition ${
                tab === tb.id
                  ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow'
                  : 'text-slate-600 hover:bg-sky-50'
              }`}
            >
              {tb.label}
            </button>
          ))}
        </div>

        {/* 1-TAB: BAHOLAR VA 5 YO'NALISHLI REYTING */}
        {tab === 'grades' && (
          <div className="space-y-3.5 anim-pop">
            <div className="frost-card rounded-2xl p-4 space-y-2.5">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Trophy size={14} className="text-amber-500" /> 5 yo'nalishli reytingingiz
              </h2>
              {[
                { label: 'Kunlik baholar', val: rating?.dailyPoints || 0, max: 100, cls: 'from-sky-400 to-blue-600' },
                { label: 'BSB nazorat', val: rating?.bsbPoints || 0, max: 50, cls: 'from-orange-400 to-amber-600' },
                { label: 'CHSB nazorat', val: rating?.chsbPoints || 0, max: 70, cls: 'from-rose-400 to-red-600' },
                { label: 'Topshiriqlar', val: rating?.questPoints || 0, max: 245, cls: 'from-emerald-400 to-teal-600' },
                { label: 'Himoyalangan Testlar', val: rating?.quizPoints || 0, max: 120, cls: 'from-purple-400 to-indigo-600' },
              ].map((item) => (
                <div key={item.label}>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span className="text-slate-700">{item.label}</span>
                    <span className="text-slate-900 font-bold">{item.val} ball</span>
                  </div>
                  <div className="h-2 bg-sky-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full bg-gradient-to-r ${item.cls} rounded-full`}
                      style={{ width: `${Math.min(100, (item.val / item.max) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {subjectsAvg?.length > 0 && (
              <div className="frost-card rounded-2xl p-4">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
                  <TrendingUp size={14} className="text-sky-600" /> Fanlar bo'yicha o'rtacha
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  {subjectsAvg.map((s) => (
                    <div
                      key={s.subject}
                      className="p-2.5 rounded-xl bg-sky-50/70 border border-sky-100 flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-semibold text-slate-700 truncate">
                        {s.subject}
                      </span>
                      <span className="text-sm font-extrabold text-sky-700 shrink-0">
                        {s.avg}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="frost-card rounded-2xl p-4">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
                So'nggi baholar
              </h2>
              {recentGrades?.length ? (
                <div className="divide-y divide-slate-100">
                  {recentGrades.map((g, idx) => (
                    <div key={idx} className="py-2 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-slate-800">{g.subject}</p>
                        <p className="text-[11px] text-slate-400">
                          {g.date} · {g.markType || 'Kunlik'}
                        </p>
                      </div>
                      <span className="text-sm font-extrabold px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700">
                        {g.display}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 text-center py-4">
                  Hozircha baholar yo'q
                </p>
              )}
            </div>
          </div>
        )}

        {/* 2-TAB: TOPSHIRIQLAR YO'L XARITASI */}
        {tab === 'quests' && (
          <div className="frost-card rounded-2xl p-4 space-y-3 anim-pop">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                🎯 Ketma-ket topshiriqlar ({quests?.completedCount || 0}/{quests?.totalCount || 10})
              </h2>
              <span className="text-xs font-extrabold text-emerald-600">
                +{quests?.totalPoints || 0} ball
              </span>
            </div>

            <div className="space-y-2">
              {(quests?.items || []).map((q) => {
                const badge =
                  q.state === 'completed'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : q.state === 'broken'
                    ? 'bg-red-50 border-red-300 text-red-900'
                    : q.state === 'active'
                    ? 'bg-sky-50 border-sky-300 text-sky-900'
                    : 'bg-slate-50 border-slate-200 text-slate-400';
                const icon =
                  q.state === 'completed'
                    ? '✅'
                    : q.state === 'broken'
                    ? '🔴'
                    : q.state === 'active'
                    ? '▶️'
                    : '🔒';

                return (
                  <div key={q.id} className={`p-3 rounded-xl border ${badge}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold">
                        {icon} {q.order}. {q.title}
                      </span>
                      <span className="text-[11px] font-bold shrink-0">
                        +{q.points} ball
                      </span>
                    </div>
                    {(q.state === 'active' || q.state === 'broken') && (
                      <p className="text-[11px] mt-1 opacity-85">{q.description}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 3-TAB: UY VAZIFASI VA DAVOMAT */}
        {tab === 'study' && (
          <div className="space-y-3.5 anim-pop">
            <div className="frost-card rounded-2xl p-4">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
                <BookOpen size={14} className="text-sky-600" /> Uy vazifalari
              </h2>
              {homework?.length ? (
                <div className="space-y-2.5">
                  {homework.map((h, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-xl bg-sky-50/70 border border-sky-100"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-bold text-sky-900">
                          {h.subject}
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white text-slate-500">
                          {h.date || '—'} · {h.source === 'emaktab' ? 'eMaktab' : 'Admin'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">{h.task}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 text-center py-4">
                  Hozircha uy vazifasi yo'q
                </p>
              )}
            </div>

            <div className="frost-card rounded-2xl p-4">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
                <Calendar size={14} className="text-indigo-600" /> Davomat
              </h2>
              <div className="grid grid-cols-4 gap-2 mb-3 text-center">
                <div className="p-2 rounded-xl bg-emerald-50 text-emerald-700">
                  <p className="text-[10px] font-semibold">Keldi</p>
                  <p className="text-base font-black">{attSummary.present || 0}</p>
                </div>
                <div className="p-2 rounded-xl bg-red-50 text-red-700">
                  <p className="text-[10px] font-semibold">Kelmadi</p>
                  <p className="text-base font-black">{attSummary.absent || 0}</p>
                </div>
                <div className="p-2 rounded-xl bg-amber-50 text-amber-700">
                  <p className="text-[10px] font-semibold">Kechikdi</p>
                  <p className="text-base font-black">{attSummary.late || 0}</p>
                </div>
                <div className="p-2 rounded-xl bg-sky-50 text-sky-700">
                  <p className="text-[10px] font-semibold">Sababli</p>
                  <p className="text-base font-black">{attSummary.excused || 0}</p>
                </div>
              </div>

              {attRecords.length > 0 && (
                <div className="divide-y divide-slate-100">
                  {attRecords.slice(0, 10).map((r, i) => (
                    <div key={i} className="py-2 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{r.date}</span>
                      <span className="font-bold">
                        {r.status === 'present'
                          ? '✅ Keldi'
                          : r.status === 'absent'
                          ? '❌ Kelmadi'
                          : r.status === 'late'
                          ? '⏰ Kechikdi'
                          : '🟡 Sababli'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 4-TAB: OYLIK 2 000 SO'M TO'LOV VA SHAFFOF G'AZNA */}
        {tab === 'finance' && (
          <div className="space-y-3.5 anim-pop">
            <div
              className={`rounded-2xl p-5 border ${
                payment?.paid
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase opacity-75">
                    Joriy oy ({payment?.month})
                  </p>
                  <h3 className="text-xl font-extrabold mt-1">
                    {payment?.paid ? "✅ To'lov qabul qilingan" : "⏳ To'lov kutilmoqda"}
                  </h3>
                  <p className="text-xs mt-1">
                    Oylik obuna: <strong>{payment?.amount?.toLocaleString('uz-UZ') || '2 000'} so'm</strong>
                  </p>
                </div>
                {payment?.paid ? (
                  <CheckCircle2 size={36} className="text-emerald-600 shrink-0" />
                ) : (
                  <AlertTriangle size={36} className="text-amber-600 shrink-0" />
                )}
              </div>
            </div>

            <div className="frost-card rounded-2xl p-4 space-y-3">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Wallet size={14} className="text-amber-600" /> Sinf G'aznasi (Shaffof hisobot)
              </h2>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-sky-50 border border-sky-100">
                  <p className="text-[11px] text-slate-500">To'lagan o'quvchilar</p>
                  <p className="text-lg font-black text-sky-700">
                    {treasury?.paidCount || 0}/{treasury?.totalStudents || 0}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
                  <p className="text-[11px] text-slate-500">Jami yig'ilgan</p>
                  <p className="text-lg font-black text-emerald-700">
                    {(treasury?.collectedAmount || 0).toLocaleString('uz-UZ')} so'm
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-[11px] text-slate-500">Server va AI xarajati</p>
                  <p className="text-base font-bold text-slate-700">
                    {(treasury?.serverCost || 0).toLocaleString('uz-UZ')} so'm
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <p className="text-[11px] text-amber-800 font-semibold">
                    💰 Pul mukofoti fondi
                  </p>
                  <p className="text-lg font-black text-amber-700">
                    {(treasury?.prizeFund || 0).toLocaleString('uz-UZ')} so'm
                  </p>
                </div>
              </div>

              <div className="bg-sky-50/70 rounded-xl p-3 text-[11px] text-slate-600 flex gap-2">
                <Sparkles size={15} className="text-sky-600 shrink-0 mt-0.5" />
                <span>
                  Oy oxirida reytingda 1-o'rinni olgan o'quvchi ushbu{' '}
                  <strong>Pul mukofoti 💰</strong> bilan taqdirlanadi!
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
