import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Save,
  Send,
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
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

function todayStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

const STATUSES = [
  { id: 'present', label: 'Keldi', icon: CheckCircle2, activeCls: 'bg-emerald-600 text-white' },
  { id: 'absent', label: 'Kelmadi', icon: XCircle, activeCls: 'bg-red-600 text-white' },
  { id: 'late', label: 'Kechikdi', icon: Clock, activeCls: 'bg-amber-500 text-white' },
  { id: 'excused', label: 'Sababli', icon: AlertCircle, activeCls: 'bg-sky-600 text-white' },
];

export default function Attendance() {
  usePageTitle('Davomat', '📔');
  const [date, setDate] = useState(todayStr);
  const [students, setStudents] = useState([]);
  const [statusMap, setStatusMap] = useState({});
  const [savedMap, setSavedMap] = useState({});
  const [notifyParents, setNotifyParents] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.allSettled([
      getStudents(),
      getDocs(query(collection(db, 'attendance'), where('date', '==', date))),
    ])
      .then(([sRes, aRes]) => {
        if (!active) return;
        const sList = sRes.status === 'fulfilled' ? sRes.value : [];
        sList.sort((a, b) => (a.fullName || '').localeCompare(b.fullName || ''));
        setStudents(sList);

        const loaded = {};
        if (aRes.status === 'fulfilled') {
          aRes.value.docs.forEach((d) => {
            const data = d.data();
            if (data.studentId && data.status) loaded[data.studentId] = data.status;
          });
        }
        setSavedMap(loaded);
        setStatusMap(loaded);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [date]);

  const markAllPresent = () => {
    const next = { ...statusMap };
    students.forEach((s) => {
      next[s.id] = 'present';
    });
    setStatusMap(next);
  };

  const handleSave = async () => {
    const entries = students.filter((s) => statusMap[s.id]);
    if (entries.length === 0) {
      toast.error('Kamida bitta o‘quvchi uchun davomat belgilang');
      return;
    }

    setSaving(true);
    try {
      const batch = writeBatch(db);
      let notifyCount = 0;

      entries.forEach((s) => {
        const st = statusMap[s.id];
        const prev = savedMap[s.id];
        const shouldNotify = notifyParents && st !== 'present' && st !== prev;
        if (shouldNotify) notifyCount += 1;

        batch.set(
          doc(db, 'attendance', `${date}_${s.id}`),
          {
            studentId: s.id,
            fullName: s.fullName || '',
            classId: s.classId || '9-A',
            date,
            status: st,
            notified: shouldNotify ? false : true,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      });

      await batch.commit();
      setSavedMap({ ...statusMap });
      toast.success(
        notifyCount > 0
          ? `Saqlandi ✅ (${notifyCount} ta ota-onaga Telegram xabar yuboriladi)`
          : 'Davomat saqlandi ✅'
      );
    } catch {
      toast.error('Saqlashda xatolik');
    } finally {
      setSaving(false);
    }
  };

  const counts = useMemo(() => {
    const c = { present: 0, absent: 0, late: 0, excused: 0 };
    students.forEach((s) => {
      const st = statusMap[s.id];
      if (st && c[st] !== undefined) c[st] += 1;
    });
    return c;
  }, [students, statusMap]);

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800">📔 Davomat</h1>
          <p className="text-slate-500 text-sm mt-1">
            Har bir o'quvchini belgilang — kelmagan/kechikkanlar haqida ota-onasiga xabar boradi
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="px-4 py-2.5 bg-white border border-sky-200 rounded-xl text-sm font-semibold outline-none"
          />
          <Button variant="secondary" onClick={markAllPresent}>
            ✅ Hammasini keldi qilish
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            <Save size={15} className="mr-1.5" />
            {saving ? 'Saqlanmoqda...' : 'Saqlash'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-4"><p className="text-xs text-slate-500">✅ Keldi</p><p className="text-xl font-extrabold text-emerald-600">{counts.present}</p></Card>
        <Card className="p-4"><p className="text-xs text-slate-500">❌ Kelmadi</p><p className="text-xl font-extrabold text-red-600">{counts.absent}</p></Card>
        <Card className="p-4"><p className="text-xs text-slate-500">⏰ Kechikdi</p><p className="text-xl font-extrabold text-amber-600">{counts.late}</p></Card>
        <Card className="p-4"><p className="text-xs text-slate-500">🟡 Sababli</p><p className="text-xl font-extrabold text-sky-600">{counts.excused}</p></Card>
      </div>

      <Card className="p-4">
        <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={notifyParents}
            onChange={(e) => setNotifyParents(e.target.checked)}
            className="w-4 h-4 accent-sky-600"
          />
          <Send size={15} className="text-sky-600" />
          Kelmadi / Kechikdi / Sababli holatlarda ota-onaga Telegram orqali xabar yuborish
        </label>
      </Card>

      <Card>
        {loading ? (
          <Loader />
        ) : students.length === 0 ? (
          <div className="p-10 text-center text-slate-400 text-sm">O'quvchilar yo'q</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {students.map((s) => {
              const cur = statusMap[s.id];
              return (
                <div
                  key={s.id}
                  className="p-4 flex items-center justify-between flex-wrap gap-3 hover:bg-sky-50/40"
                >
                  <div>
                    <p className="font-semibold text-sm text-slate-800">{s.fullName}</p>
                    <p className="text-xs text-slate-400">{s.classId}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {STATUSES.map((st) => {
                      const active = cur === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() =>
                            setStatusMap((p) => ({ ...p, [s.id]: st.id }))
                          }
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                            active
                              ? st.activeCls
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          <st.icon size={13} /> {st.label}
                        </button>
                      );
                    })}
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
