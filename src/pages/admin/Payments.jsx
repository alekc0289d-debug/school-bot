import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCheck,
  CheckCircle2,
  Clock,
  Coins,
  Save,
  Search,
  Send,
} from 'lucide-react';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import toast from 'react-hot-toast';
import { usePageTitle } from '../../hooks/usePageTitle';
import { db } from '../../services/firebase';
import { getStudents } from '../../services/students';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Loader from '../../components/ui/Loader';

function currentMonthStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export default function Payments() {
  usePageTitle("To'lovlar va Jarima", '💰');
  const [month, setMonth] = useState(currentMonthStr);
  const [students, setStudents] = useState([]);
  const [payMap, setPayMap] = useState({});

  const [monthlyFee, setMonthlyFee] = useState(2000);
  const [serverCost, setServerCost] = useState(0);
  const [penaltyAmount, setPenaltyAmount] = useState(20000);
  const [penaltyDeadline, setPenaltyDeadline] = useState('');
  const [termsUrl, setTermsUrl] = useState('https://school-65-uz.netlify.app/terms');

  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [sendingPenalties, setSendingPenalties] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all'); // all | paid | unpaid | penalty

  const loadData = async (targetMonth) => {
    setLoading(true);
    try {
      const [sRes, pRes, cfgRes] = await Promise.allSettled([
        getStudents(),
        getDocs(query(collection(db, 'payments'), where('month', '==', targetMonth))),
        getDoc(doc(db, 'settings', 'general')),
      ]);

      const sList = sRes.status === 'fulfilled' ? sRes.value : [];
      sList.sort((a, b) => (a.fullName || '').localeCompare(b.fullName || ''));
      setStudents(sList);

      const map = {};
      if (pRes.status === 'fulfilled') {
        pRes.value.docs.forEach((d) => {
          const data = d.data();
          if (data.studentId) map[data.studentId] = data;
        });
      }
      setPayMap(map);

      if (cfgRes.status === 'fulfilled' && cfgRes.value.exists()) {
        const cfg = cfgRes.value.data();
        if (cfg.monthlyFee !== undefined) setMonthlyFee(Number(cfg.monthlyFee) || 2000);
        if (cfg.serverCost !== undefined) setServerCost(Number(cfg.serverCost) || 0);
        if (cfg.penaltyAmount !== undefined) setPenaltyAmount(Number(cfg.penaltyAmount) || 20000);
        if (cfg.penaltyDeadline !== undefined) setPenaltyDeadline(cfg.penaltyDeadline || '');
        if (cfg.termsUrl) setTermsUrl(cfg.termsUrl);
      }
    } catch {
      toast.error("Ma'lumotlarni yuklashda xato");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(month);
  }, [month]);

  const togglePaid = async (st) => {
    const prev = Boolean(payMap[st.id]?.paid);
    const nextPaid = !prev;
    const docId = `${month}_${st.id}`;

    try {
      await setDoc(
        doc(db, 'payments', docId),
        {
          studentId: st.id,
          fullName: st.fullName || '',
          classId: st.classId || '9-A',
          month,
          amount: Number(monthlyFee) || 2000,
          paid: nextPaid,
          penaltyApplied: nextPaid ? false : Boolean(payMap[st.id]?.penaltyApplied),
          notified: nextPaid ? false : true,
          updatedAt: serverTimestamp(),
          ...(nextPaid ? { paidAt: serverTimestamp() } : {}),
        },
        { merge: true }
      );
      setPayMap((p) => ({
        ...p,
        [st.id]: {
          ...(p[st.id] || {}),
          studentId: st.id,
          paid: nextPaid,
          penaltyApplied: nextPaid ? false : Boolean(p[st.id]?.penaltyApplied),
          amount: monthlyFee,
        },
      }));
      toast.success(
        nextPaid
          ? `${st.fullName}: to'ladi ✅ (Botdan chek yuboriladi)`
          : `${st.fullName}: kutilmoqda`
      );
    } catch {
      toast.error('Saqlashda xatolik');
    }
  };

  const togglePenalty = async (st) => {
    const prevPen = Boolean(payMap[st.id]?.penaltyApplied);
    const nextPen = !prevPen;
    const docId = `${month}_${st.id}`;

    try {
      await setDoc(
        doc(db, 'payments', docId),
        {
          studentId: st.id,
          fullName: st.fullName || '',
          classId: st.classId || '9-A',
          month,
          penaltyApplied: nextPen,
          penaltyAmount: Number(penaltyAmount) || 20000,
          penaltyDeadline: penaltyDeadline || '',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setPayMap((p) => ({
        ...p,
        [st.id]: {
          ...(p[st.id] || {}),
          studentId: st.id,
          penaltyApplied: nextPen,
          penaltyAmount,
        },
      }));
      toast.success(nextPen ? `${st.fullName}: jarima belgilandi` : `${st.fullName}: jarima olib tashlandi`);
    } catch {
      toast.error('Xatolik');
    }
  };

  const markAllPaid = async () => {
    if (!window.confirm(`${month} oyi uchun HAMMA o'quvchilarni to'lagan deb belgilaysizmi?`)) return;
    try {
      const batch = writeBatch(db);
      const nextMap = { ...payMap };
      students.forEach((s) => {
        const wasPaid = Boolean(payMap[s.id]?.paid);
        batch.set(
          doc(db, 'payments', `${month}_${s.id}`),
          {
            studentId: s.id,
            fullName: s.fullName || '',
            classId: s.classId || '9-A',
            month,
            amount: Number(monthlyFee) || 2000,
            paid: true,
            penaltyApplied: false,
            notified: wasPaid ? true : false,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        nextMap[s.id] = { ...(nextMap[s.id] || {}), studentId: s.id, paid: true, penaltyApplied: false, amount: monthlyFee };
      });
      await batch.commit();
      setPayMap(nextMap);
      toast.success('Barcha o‘quvchilar to‘langan deb belgilandi ✅');
    } catch {
      toast.error('Ommaviy saqlashda xato');
    }
  };

  const saveConfig = async () => {
    setSavingConfig(true);
    try {
      await setDoc(
        doc(db, 'settings', 'general'),
        {
          monthlyFee: Number(monthlyFee) || 2000,
          serverCost: Math.max(0, Number(serverCost) || 0),
          penaltyAmount: Number(penaltyAmount) || 20000,
          penaltyDeadline: penaltyDeadline || '',
          termsUrl: termsUrl.trim() || 'https://school-65-uz.netlify.app/terms',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      toast.success("To'lov va jarima sozlamalari saqlandi ✅");
    } catch {
      toast.error('Saqlashda xato');
    } finally {
      setSavingConfig(false);
    }
  };

  const triggerUnpaidNotificationNow = async () => {
    const unpaidCount = students.length - paidCount;
    if (unpaidCount <= 0) {
      toast.success("Hamma o'quvchi to'lovni qilgan ✅");
      return;
    }
    if (
      !window.confirm(
        `${unpaidCount} nafar to'lov qilmagan o'quvchi va ularning ota-onasiga jarima (${Number(
          penaltyAmount
        ).toLocaleString('uz-UZ')} so'm) haqida hoziroq Telegram xabar yuborilsinmi?`
      )
    ) {
      return;
    }

    setSendingPenalties(true);
    try {
      await saveConfig();
      await addDoc(collection(db, 'bot_commands_queue'), {
        type: 'send_unpaid_penalties',
        month,
        done: false,
        createdAt: serverTimestamp(),
      });
      toast.success("Buyruq botga yuborildi! 1 daqiqa ichida barcha to'lamaganlarga xabar boradi 📲");
    } catch {
      toast.error('Buyruq yuborishda xato');
    } finally {
      setSendingPenalties(false);
    }
  };

  const paidCount = useMemo(
    () => students.filter((s) => payMap[s.id]?.paid).length,
    [students, payMap]
  );
  const penaltyCount = useMemo(
    () => students.filter((s) => !payMap[s.id]?.paid && payMap[s.id]?.penaltyApplied).length,
    [students, payMap]
  );
  const collected = useMemo(
    () =>
      students.reduce(
        (sum, s) =>
          payMap[s.id]?.paid
            ? sum + (Number(payMap[s.id]?.amount) || Number(monthlyFee) || 2000)
            : sum,
        0
      ),
    [students, payMap, monthlyFee]
  );
  const prizeFund = Math.max(0, collected - (Number(serverCost) || 0));

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return students.filter((s) => {
      if (q && !(s.fullName || '').toLowerCase().includes(q)) return false;
      const isPaid = Boolean(payMap[s.id]?.paid);
      const hasPen = !isPaid && Boolean(payMap[s.id]?.penaltyApplied);
      if (filter === 'paid' && !isPaid) return false;
      if (filter === 'unpaid' && isPaid) return false;
      if (filter === 'penalty' && !hasPen) return false;
      return true;
    });
  }, [students, payMap, search, filter]);

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800">
            💰 To'lovlar, Jarima va G'azna ({month})
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Oylik to'lov nazorati, jarima muddati va to'lamaganlarga tezkor xabarnoma
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="px-4 py-2.5 bg-white border border-sky-200 rounded-xl text-sm font-semibold outline-none"
          />
          <Button variant="secondary" onClick={markAllPaid}>
            <CheckCheck size={15} className="mr-1.5" /> Hammasini to'langan qilish
          </Button>
          <Button
            variant="danger"
            onClick={triggerUnpaidNotificationNow}
            disabled={sendingPenalties}
          >
            <Send size={15} className="mr-1.5" />
            {sendingPenalties ? 'Yuborilmoqda...' : "To'lamaganlarga xabar yuborish"}
          </Button>
        </div>
      </div>

      {/* Statistika */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <p className="text-xs text-slate-500 font-semibold">To'laganlar</p>
          <p className="text-2xl font-extrabold text-sky-600 mt-1">
            {paidCount} / {students.length}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-slate-500 font-semibold">Jami yig'ilgan</p>
          <p className="text-2xl font-extrabold text-emerald-600 mt-1">
            {collected.toLocaleString('uz-UZ')} so'm
          </p>
        </Card>
        <Card className="p-5 !bg-red-50/80 !border-red-200">
          <p className="text-xs text-red-700 font-bold flex items-center gap-1">
            <AlertTriangle size={14} /> Jarimadagilar
          </p>
          <p className="text-2xl font-black text-red-700 mt-1">
            {penaltyCount} ta
          </p>
        </Card>
        <Card className="p-5 !bg-amber-50/90 !border-amber-200">
          <p className="text-xs text-amber-800 font-bold flex items-center gap-1">
            <Coins size={14} /> Pul mukofoti fondi
          </p>
          <p className="text-2xl font-black text-amber-700 mt-1">
            {prizeFund.toLocaleString('uz-UZ')} so'm
          </p>
        </Card>
      </div>

      {/* Boshqaruv sozlamalari */}
      <Card className="p-5">
        <h2 className="text-sm font-bold text-slate-800 mb-3">⚙️ Tarif va Jarima boshqaruvi</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Oylik to'lov (so'm)</label>
            <input
              type="number"
              value={monthlyFee}
              onChange={(e) => setMonthlyFee(e.target.value)}
              className="w-full px-3 py-2 border border-sky-200 rounded-xl text-sm outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Server/AI xarajati</label>
            <input
              type="number"
              value={serverCost}
              onChange={(e) => setServerCost(e.target.value)}
              className="w-full px-3 py-2 border border-sky-200 rounded-xl text-sm outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-red-700 mb-1">Jarima (so'm)</label>
            <input
              type="number"
              value={penaltyAmount}
              onChange={(e) => setPenaltyAmount(e.target.value)}
              className="w-full px-3 py-2 border border-red-200 rounded-xl text-sm outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-red-700 mb-1">Jarima oxirgi sanasi</label>
            <input
              type="date"
              value={penaltyDeadline}
              onChange={(e) => setPenaltyDeadline(e.target.value)}
              className="w-full px-3 py-2 border border-red-200 rounded-xl text-sm outline-none"
            />
          </div>
          <Button onClick={saveConfig} disabled={savingConfig}>
            <Save size={15} className="mr-1.5" />
            {savingConfig ? 'Saqlanmoqda...' : 'Saqlash'}
          </Button>
        </div>
      </Card>

      {/* Filtr */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ism bo'yicha qidirish..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-sky-200 rounded-xl text-sm outline-none"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          {[
            { id: 'all', label: 'Hammasi' },
            { id: 'paid', label: "✅ To'lagan" },
            { id: 'unpaid', label: "⏳ To'lamagan" },
            { id: 'penalty', label: '⚠️ Jarimada' },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                filter === f.id
                  ? 'bg-sky-600 text-white'
                  : 'bg-white text-slate-700 border border-sky-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* O'quvchilar ro'yxati */}
      <Card>
        {loading ? (
          <Loader />
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-slate-400 text-sm">O'quvchilar topilmadi</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((s) => {
              const paid = Boolean(payMap[s.id]?.paid);
              const hasPen = !paid && Boolean(payMap[s.id]?.penaltyApplied);
              return (
                <div
                  key={s.id}
                  className="p-4 flex items-center justify-between flex-wrap gap-3 hover:bg-sky-50/40 transition"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-bold ${
                        paid ? 'bg-emerald-500' : hasPen ? 'bg-red-500' : 'bg-slate-400'
                      }`}
                    >
                      {s.fullName?.[0]?.toUpperCase()}
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-slate-800">{s.fullName}</p>
                      <p className="text-xs text-slate-500">
                        {s.classId}
                        {hasPen && (
                          <span className="ml-2 text-red-600 font-bold">
                            · ⚠️ Jarima: {Number(payMap[s.id]?.penaltyAmount || penaltyAmount).toLocaleString('uz-UZ')} so'm
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {!paid && (
                      <button
                        type="button"
                        onClick={() => togglePenalty(s)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold transition ${
                          hasPen
                            ? 'bg-red-100 text-red-800 hover:bg-red-200'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {hasPen ? '❌ Jarimani olish' : '⚠️ Jarima yozish'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => togglePaid(s)}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
                        paid
                          ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                      }`}
                    >
                      {paid ? (
                        <>
                          <CheckCircle2 size={15} /> To'ladi
                        </>
                      ) : (
                        <>
                          <Clock size={15} /> To'ladi deb belgilash
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
