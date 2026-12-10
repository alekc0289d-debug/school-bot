import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calculator,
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
import { jadval as jadvalFallback } from '../constants/jadval';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');

const TABS = [
  { id: 'grades', label: '📊 Baholar' },
  { id: 'schedule', label: '📅 Jadval' },
  { id: 'quests', label: '🎯 Topshiriq' },
  { id: 'study', label: '📚 Vazifa' },
  { id: 'finance', label: "💰 To'lov" },
];

const SCHOOL_DAYS = [
  { full: 'Dushanba', short: 'Dush' },
  { full: 'Seshanba', short: 'Sesh' },
  { full: 'Chorshanba', short: 'Chor' },
  { full: 'Payshanba', short: 'Pay' },
  { full: 'Juma', short: 'Jum' },
  { full: 'Shanba', short: 'Shan' },
];

function getTodayDayName() {
  const d = new Date().getDay(); // 0=Yak, 1=Dush..6=Shan
  if (d >= 1 && d <= 6) return SCHOOL_DAYS[d - 1].full;
  return 'Dushanba';
}

function gradeBadgeColor(val) {
  const num = parseFloat(String(val).replace(/[^\d.]/g, ''));
  if (Number.isNaN(num)) return 'bg-slate-100 text-slate-600';
  if (String(val).includes('%')) {
    if (num >= 85) return 'bg-emerald-100 text-emerald-700';
    if (num >= 70) return 'bg-sky-100 text-sky-700';
    if (num >= 55) return 'bg-amber-100 text-amber-700';
    return 'bg-red-100 text-red-700';
  }
  if (num >= 8.5) return 'bg-emerald-100 text-emerald-700';
  if (num >= 7) return 'bg-sky-100 text-sky-700';
  if (num >= 5.5) return 'bg-amber-100 text-amber-700';
  return 'bg-red-100 text-red-700';
}

export default function StudentMiniApp() {
  usePageTitle('❄️ Mening Kabinetim');

  const [initData, setInitData] = useState('');
  const [stage, setStage] = useState('loading');
  const [tab, setTab] = useState('grades');
  const [selectedDay, setSelectedDay] = useState(getTodayDayName);
  const [profile, setProfile] = useState(null);
  const [errMsg, setErrMsg] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // Interaktiv choraklik baho kalkulyatori
  const [calcDaily, setCalcDaily] = useState(8.5);
  const [calcBsb, setCalcBsb] = useState(80);
  const [calcChsb, setCalcChsb] = useState(80);

  const loadProfile = useCallback(async (dataStr) => {
    setRefreshing(true);
    try {
      const res = await fetch(`${API_URL}/api/student/profile`, {
        headers: { 'X-Telegram-Init-Data': dataStr },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Ma'lumot olinmadi");
      setProfile(data);
      if (data.rating?.avg) setCalcDaily(data.rating.avg);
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

  // Jadvalni tayyorlash (serverdan kelsa o'sha, bo'lmasa yangi jadval.js dan)
  const scheduleByDay = useMemo(() => {
    const source =
      profile?.schedule && profile.schedule.length > 0
        ? profile.schedule
        : jadvalFallback.flatMap((d) =>
            d.lessons.map((l) => ({ ...l, dayOfWeek: d.dayOfWeek }))
          );

    const grouped = {};
    source.forEach((l) => {
      const day = l.dayOfWeek || 'Dushanba';
      if (!grouped[day]) grouped[day] = {};
      const num = l.lessonNumber || 1;
      if (!grouped[day][num]) grouped[day][num] = [];
      grouped[day][num].push(l);
    });
    return grouped;
  }, [profile?.schedule]);

  const todayLessonsCount = useMemo(() => {
    const todayMap = scheduleByDay[getTodayDayName()] || {};
    return Object.keys(todayMap).length;
  }, [scheduleByDay]);

  if (stage === 'loading') {
    return (
      <div className="min-h-screen winter-aurora flex items-center justify-center p-6 text-white">
        <div className="text-center anim-pop">
          <div className="w-14 h-14 border-4 border-white/30 border-t-white rounded-full animate-spin mx-auto mb-4" />
          <p className="text-sm font-bold tracking-wide">
            ❄️ Shaxsiy kabinet ochilmoqda...
          </p>
        </div>
      </div>
    );
  }

  if (stage === 'outside' || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center p-5">
        <div className="frost-card rounded-3xl p-7 max-w-sm text-center anim-pop">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-sky-100 flex items-center justify-center mb-4">
            <Lock size={34} className="text-sky-600" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-800 mb-2">
            Shaxsiy Kabinet
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {errMsg ||
              "Kabinetni ochish uchun Telegram botdagi «📱 Kabinet» tugmasini bosing."}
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
  const totalAtt =
    (attSummary.present || 0) +
    (attSummary.absent || 0) +
    (attSummary.late || 0) +
    (attSummary.excused || 0);
  const attRate = totalAtt
    ? Math.round(((attSummary.present || 0) / totalAtt) * 100)
    : 100;

  // Kalkulyator natijasi: Kunlik 20% + BSB 40% + CHSB 40%
  const calcFinalPct = Math.round(
    (Number(calcDaily) / 10) * 100 * 0.2 +
      Number(calcBsb) * 0.4 +
      Number(calcChsb) * 0.4
  );
  const calcMark =
    calcFinalPct >= 86 ? '5 (A’lo)' : calcFinalPct >= 71 ? '4 (Yaxshi)' : calcFinalPct >= 56 ? '3 (Qoniqarli)' : '2';

  const dayLessonNums = Object.keys(scheduleByDay[selectedDay] || {})
    .map(Number)
    .sort((a, b) => a - b);

  return (
    <div className="min-h-screen pb-12 px-3.5 pt-4">
      <div className="max-w-md mx-auto space-y-4">
        {/* Qishki Aurora Hero Karta */}
        <div className="winter-aurora rounded-3xl p-5 text-white shadow-2xl shadow-sky-500/25 relative overflow-hidden anim-pop">
          <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-white/10 blur-2xl pointer-events-none" />

          <div className="flex items-start justify-between gap-2 relative z-10">
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center text-3xl shadow-inner animate-float-slow">
                {genderBadge}
              </div>
              <div>
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider bg-white/20 backdrop-blur px-2.5 py-0.5 rounded-full">
                  {viewerRole === 'parent' ? '👪 Ota-ona kabineti' : "🎓 O'quvchi"} · {student.classId}
                </span>
                <h1 className="text-xl font-extrabold mt-1 leading-tight drop-shadow-sm">
                  {student.fullName}
                </h1>
              </div>
            </div>

            <button
              type="button"
              onClick={() => loadProfile(initData)}
              disabled={refreshing}
              className="p-2.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur transition"
              title="Yangilash"
            >
              <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
            </button>
          </div>

          {/* 3 ta asosiy ko'rsatkich */}
          <div className="grid grid-cols-3 gap-2.5 mt-5 relative z-10">
            <div className="bg-white/15 backdrop-blur-md border border-white/20 rounded-2xl p-3 text-center">
              <p className="text-[10px] text-sky-100 font-semibold">Sinfdagi o'rin</p>
              <p className="text-2xl font-black mt-0.5">
                {rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank || '—'}`}
                {rank > 3 && (
                  <span className="text-xs font-normal opacity-80">/{totalStudents}</span>
                )}
              </p>
            </div>
            <div className="bg-white/15 backdrop-blur-md border border-white/20 rounded-2xl p-3 text-center">
              <p className="text-[10px] text-sky-100 font-semibold">Kompleks ball</p>
              <p className="text-2xl font-black text-amber-200 mt-0.5">
                {rating?.totalPoints ?? 0}
              </p>
            </div>
            <div className="bg-white/15 backdrop-blur-md border border-white/20 rounded-2xl p-3 text-center">
              <p className="text-[10px] text-sky-100 font-semibold">Kunlik o'rtacha</p>
              <p className="text-2xl font-black text-emerald-200 mt-0.5">
                {rating?.avg ?? 0}
              </p>
            </div>
          </div>

          {/* Bugungi tezkor holat */}
          <button
            type="button"
            onClick={() => setTab('schedule')}
            className="mt-3.5 w-full bg-slate-900/30 hover:bg-slate-900/40 backdrop-blur border border-white/15 rounded-2xl px-3.5 py-2.5 flex items-center justify-between text-xs transition relative z-10"
          >
            <span className="font-semibold">
              ❄️ Bugun ({getTodayDayName()}): <b>{todayLessonsCount} ta dars</b>
            </span>
            <span className="text-sky-200 font-bold">Jadvalni ko'rish →</span>
          </button>
        </div>

        {/* 5 ta Tab */}
        <div className="flex gap-1.5 overflow-x-auto bg-white/85 backdrop-blur p-1.5 rounded-2xl border border-sky-200 shadow-sm">
          {TABS.map((tb) => (
            <button
              key={tb.id}
              type="button"
              onClick={() => setTab(tb.id)}
              className={`flex-1 min-w-[74px] py-2 px-2 rounded-xl text-[11px] font-bold whitespace-nowrap transition ${
                tab === tb.id
                  ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-md'
                  : 'text-slate-600 hover:bg-sky-50'
              }`}
            >
              {tb.label}
            </button>
          ))}
        </div>

        {/* 1-TAB: BAHOLAR, REYTING VA KALKULYATOR */}
        {tab === 'grades' && (
          <div className="space-y-4 anim-pop">
            <div className="frost-card rounded-2xl p-4 space-y-3">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Trophy size={15} className="text-amber-500" /> 5 yo'nalishli reytingingiz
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
                    <span className="text-slate-900 font-extrabold">{item.val} ball</span>
                  </div>
                  <div className="h-2.5 bg-sky-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full bg-gradient-to-r ${item.cls} rounded-full transition-all duration-700`}
                      style={{ width: `${Math.min(100, (item.val / item.max) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Choraklik baho kalkulyatori */}
            <div className="frost-card rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Calculator size={15} className="text-indigo-600" /> Choraklik kalkulyator
                </h2>
                <span className="text-xs font-black px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700">
                  {calcFinalPct}% → {calcMark}
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div>
                  <div className="flex justify-between font-semibold text-slate-600 mb-0.5">
                    <span>Kunlik o'rtacha (1–10):</span>
                    <span className="font-extrabold text-sky-700">{calcDaily}</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    step="0.5"
                    value={calcDaily}
                    onChange={(e) => setCalcDaily(e.target.value)}
                    className="w-full accent-sky-600"
                  />
                </div>
                <div>
                  <div className="flex justify-between font-semibold text-slate-600 mb-0.5">
                    <span>BSB natija (%):</span>
                    <span className="font-extrabold text-orange-600">{calcBsb}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={calcBsb}
                    onChange={(e) => setCalcBsb(e.target.value)}
                    className="w-full accent-orange-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between font-semibold text-slate-600 mb-0.5">
                    <span>CHSB natija (%):</span>
                    <span className="font-extrabold text-rose-600">{calcChsb}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={calcChsb}
                    onChange={(e) => setCalcChsb(e.target.value)}
                    className="w-full accent-rose-500"
                  />
                </div>
              </div>
            </div>

            {subjectsAvg?.length > 0 && (
              <div className="frost-card rounded-2xl p-4">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
                  <TrendingUp size={15} className="text-sky-600" /> Fanlar bo'yicha o'rtacha
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  {subjectsAvg.map((s) => (
                    <div
                      key={s.subject}
                      className="p-2.5 rounded-xl bg-white border border-sky-100 flex items-center justify-between gap-2 shadow-sm"
                    >
                      <span className="text-xs font-semibold text-slate-700 truncate">
                        {s.subject}
                      </span>
                      <span
                        className={`text-xs font-extrabold px-2 py-0.5 rounded-lg shrink-0 ${gradeBadgeColor(
                          s.avg
                        )}`}
                      >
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
                    <div key={idx} className="py-2.5 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-slate-800">{g.subject}</p>
                        <p className="text-[11px] text-slate-400">
                          {g.date} · {g.markType || 'Kunlik'}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-extrabold px-2.5 py-1 rounded-lg ${gradeBadgeColor(
                          g.display
                        )}`}
                      >
                        {g.display}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 text-center py-4">Hozircha baholar yo'q</p>
              )}
            </div>
          </div>
        )}

        {/* 2-TAB: YANGI DARS JADVALI (Guruhlari bilan) */}
        {tab === 'schedule' && (
          <div className="space-y-3 anim-pop">
            <div className="grid grid-cols-6 gap-1 bg-white/85 p-1.5 rounded-2xl border border-sky-200">
              {SCHOOL_DAYS.map((d) => {
                const active = selectedDay === d.full;
                const isToday = getTodayDayName() === d.full;
                return (
                  <button
                    key={d.full}
                    type="button"
                    onClick={() => setSelectedDay(d.full)}
                    className={`py-2 rounded-xl text-xs font-bold transition relative ${
                      active
                        ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow'
                        : 'text-slate-600 hover:bg-sky-50'
                    }`}
                  >
                    {d.short}
                    {isToday && (
                      <span
                        className={`block w-1.5 h-1.5 rounded-full mx-auto mt-0.5 ${
                          active ? 'bg-amber-300' : 'bg-sky-500'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="frost-card rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-slate-800 flex items-center gap-1.5">
                  📅 {selectedDay}
                </h2>
                <span className="text-xs font-bold text-sky-600">
                  {dayLessonNums.length} soat dars
                </span>
              </div>

              {dayLessonNums.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">
                  Bu kuni dars yo'q
                </p>
              ) : (
                dayLessonNums.map((num) => {
                  const groupItems = scheduleByDay[selectedDay][num];
                  const first = groupItems[0];
                  return (
                    <div
                      key={num}
                      className="p-3 rounded-2xl bg-sky-50/70 border border-sky-100 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold text-sky-800 uppercase">
                          {num}-dars
                        </span>
                        {first.startTime && (
                          <span className="text-[11px] font-bold text-sky-700 bg-white px-2.5 py-0.5 rounded-full border border-sky-200">
                            ⏰ {first.startTime} – {first.endTime || '—'}
                          </span>
                        )}
                      </div>

                      <div
                        className={`grid gap-2 ${
                          groupItems.length > 1 ? 'grid-cols-2' : 'grid-cols-1'
                        }`}
                      >
                        {groupItems.map((l, idx) => (
                          <div
                            key={idx}
                            className="bg-white rounded-xl p-2.5 border border-slate-100 shadow-sm"
                          >
                            {groupItems.length > 1 && (
                              <span className="text-[9px] font-extrabold uppercase text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">
                                {idx + 1}-guruh
                              </span>
                            )}
                            <p className="text-xs font-extrabold text-slate-800 mt-0.5">
                              {l.subject}
                            </p>
                            {l.teacher && (
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                👩‍🏫 {l.teacher}
                              </p>
                            )}
                            {l.room && (
                              <p className="text-[10px] text-sky-700 font-semibold mt-0.5">
                                🚪 {l.room}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* 3-TAB: TOPSHIRIQLAR YO'L XARITASI */}
        {tab === 'quests' && (
          <div className="frost-card rounded-2xl p-4 space-y-3 anim-pop">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                🎯 Ketma-ket topshiriqlar ({quests?.completedCount || 0}/{quests?.totalCount || 10})
              </h2>
              <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">
                +{quests?.totalPoints || 0} ball
              </span>
            </div>

            <div className="space-y-2.5 relative">
              {(quests?.items || []).map((q) => {
                const badge =
                  q.state === 'completed'
                    ? 'bg-emerald-50/90 border-emerald-200 text-emerald-900'
                    : q.state === 'broken'
                    ? 'bg-red-50 border-red-300 text-red-900'
                    : q.state === 'active'
                    ? 'bg-sky-50 border-sky-400 text-sky-900 shadow-sm'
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
                  <div key={q.id} className={`p-3 rounded-2xl border ${badge}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold">
                        {icon} {q.order}. {q.title}
                      </span>
                      <span className="text-[11px] font-bold shrink-0">
                        +{q.points} ball
                      </span>
                    </div>
                    {(q.state === 'active' || q.state === 'broken') && (
                      <p className="text-[11px] mt-1.5 leading-relaxed opacity-90">
                        {q.description}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 4-TAB: UY VAZIFASI VA DAVOMAT */}
        {tab === 'study' && (
          <div className="space-y-4 anim-pop">
            <div className="frost-card rounded-2xl p-4">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
                <BookOpen size={15} className="text-sky-600" /> Uy vazifalari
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
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            h.source === 'emaktab'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-white text-slate-500'
                          }`}
                        >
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
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Calendar size={15} className="text-indigo-600" /> Davomat
                </h2>
                <span className="text-xs font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                  {attRate}% qatnashuv
                </span>
              </div>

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

        {/* 5-TAB: OYLIK 2 000 SO'M TO'LOV VA SHAFFOF G'AZNA */}
        {tab === 'finance' && (
          <div className="space-y-4 anim-pop">
            <div
              className={`rounded-2xl p-5 border shadow-sm ${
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
                    Oylik obuna:{' '}
                    <strong>{payment?.amount?.toLocaleString('uz-UZ') || '2 000'} so'm</strong>
                  </p>
                </div>
                {payment?.paid ? (
                  <CheckCircle2 size={38} className="text-emerald-600 shrink-0" />
                ) : (
                  <AlertTriangle size={38} className="text-amber-600 shrink-0" />
                )}
              </div>
            </div>

            <div className="frost-card rounded-2xl p-4 space-y-3">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Wallet size={15} className="text-amber-600" /> Sinf G'aznasi (Shaffof hisobot)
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
