import { useEffect, useMemo, useState } from 'react';
import { Wallet, CheckCircle2, Clock, Coins, Save, Search } from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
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
  usePageTitle("To'lovlar (G'azna)", '💰');
  const [month, setMonth] = useState(currentMonthStr);
  const [students, setStudents] = useState([]);
  const [payMap, setPayMap] = useState({});
  const [monthlyFee, setMonthlyFee] = useState(2000);
  const [serverCost, setServerCost] = useState(0);
  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all'); // all | paid | unpaid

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
          notified: nextPaid ? false : true,
          updatedAt: serverTimestamp(),
          ...(nextPaid ? { paidAt: serverTimestamp() } : {}),
        },
        { merge: true }
      );
      setPayMap((p) => ({
        ...p,
        [st.id]: { ...(p[st.id] || {}), studentId: st.id, paid: nextPaid, amount: monthlyFee },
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

  const saveTreasuryConfig = async () => {
    setSavingConfig(true);
    try {
      await setDoc(
        doc(db, 'settings', 'general'),
        {
          monthlyFee: Number(monthlyFee) || 2000,
          serverCost: Math.max(0, Number(serverCost) || 0),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      toast.success("G'azna sozlamalari saqlandi ✅");
    } catch {
      toast.error('Saqlashda xato');
    } finally {
      setSavingConfig(false);
    }
  };

  const paidCount = useMemo(
    () => students.filter((s) => payMap[s.id]?.paid).length,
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
      if (filter === 'paid' && !isPaid) return false;
      if (filter === 'unpaid' && isPaid) return false;
      return true;
    });
  }, [students, payMap, search, filter]);

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800">
            💰 To'lovlar va G'azna ({month})
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Oylik 2 000 so'm to'lovlar nazorati va Pul mukofoti fondi
          </p>
        </div>

        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="px-4 py-2.5 bg-white border border-sky-200 rounded-xl text-sm font-semibold outline-none"
        />
      </div>

      {/* Shaffof G'azna Hisobi */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
        <Card className="p-5">
          <p className="text-xs text-slate-500 font-semibold">Server/AI xarajati</p>
          <p className="text-2xl font-extrabold text-slate-700 mt-1">
            {Number(serverCost || 0).toLocaleString('uz-UZ')} so'm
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

      {/* Tarif va Xarajat sozlamasi */}
      <Card className="p-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Oylik to'lov (so'm)
            </label>
            <input
              type="number"
              value={monthlyFee}
              onChange={(e) => setMonthlyFee(e.target.value)}
              className="w-full px-3.5 py-2 border border-sky-200 rounded-xl text-sm outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Oylik server/AI xarajati (so'm)
            </label>
            <input
              type="number"
              value={serverCost}
              onChange={(e) => setServerCost(e.target.value)}
              className="w-full px-3.5 py-2 border border-sky-200 rounded-xl text-sm outline-none"
            />
          </div>
          <Button onClick={saveTreasuryConfig} disabled={savingConfig}>
            <Save size={15} className="mr-1.5" />
            {savingConfig ? 'Saqlanmoqda...' : 'Sozlamani saqlash'}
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
        <div className="flex gap-2">
          {[
            { id: 'all', label: 'Hammasi' },
            { id: 'paid', label: "✅ To'lagan" },
            { id: 'unpaid', label: "⏳ To'lamagan" },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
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
          <div className="p-10 text-center text-slate-400 text-sm">
            O'quvchilar topilmadi
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((s) => {
              const paid = Boolean(payMap[s.id]?.paid);
              return (
                <div
                  key={s.id}
                  className="p-4 flex items-center justify-between gap-3 hover:bg-sky-50/40 transition"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-bold ${
                        paid ? 'bg-emerald-500' : 'bg-slate-400'
                      }`}
                    >
                      {s.fullName?.[0]?.toUpperCase()}
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-slate-800">{s.fullName}</p>
                      <p className="text-xs text-slate-500">{s.classId}</p>
                    </div>
                  </div>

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
                        <CheckCircle2 size={15} /> To'ladi ({monthlyFee} so'm)
                      </>
                    ) : (
                      <>
                        <Clock size={15} /> Kutilmoqda (Belgilash)
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
