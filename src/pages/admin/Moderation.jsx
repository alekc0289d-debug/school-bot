import { useCallback, useEffect, useState } from 'react';
import { ShieldAlert, Unlock, RefreshCw } from 'lucide-react';
import {
  collection,
  deleteField,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  updateDoc,
} from 'firebase/firestore';
import toast from 'react-hot-toast';
import { usePageTitle } from '../../hooks/usePageTitle';
import { db } from '../../services/firebase';
import { getStudents } from '../../services/students';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Loader from '../../components/ui/Loader';

export default function Moderation() {
  usePageTitle('Test nazorati', '🛡️');
  const [violations, setViolations] = useState([]);
  const [blockedList, setBlockedList] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    Promise.allSettled([
      getStudents(),
      getDocs(
        query(collection(db, 'quiz_violations'), orderBy('timestamp', 'desc'), limit(40))
      ),
      getDocs(collection(db, 'quiz_results')),
    ])
      .then(([sRes, vRes, rRes]) => {
        const students = sRes.status === 'fulfilled' ? sRes.value : [];
        const sMap = {};
        students.forEach((s) => {
          sMap[s.id] = s;
        });

        const vDocs = vRes.status === 'fulfilled' ? vRes.value.docs : [];
        setViolations(vDocs.map((d) => ({ id: d.id, ...d.data() })));

        const now = new Date();
        const rDocs = rRes.status === 'fulfilled' ? rRes.value.docs : [];
        const blocked = [];
        rDocs.forEach((d) => {
          const data = d.data();
          const until = data.cooldownUntil?.toDate?.();
          if (until && until > now) {
            blocked.push({
              id: d.id,
              fullName: sMap[d.id]?.fullName || d.id,
              until,
            });
          }
        });
        setBlockedList(blocked);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const unlockStudent = async (sid, name) => {
    try {
      await updateDoc(doc(db, 'quiz_results', sid), {
        cooldownUntil: deleteField(),
      });
      toast.success(`${name} uchun test ochildi ✅`);
      load();
    } catch (err) {
      toast.error(err.message || 'Xatolik');
    }
  };

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800">
            🛡️ Test nazorati (Anti-Cheat)
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Qoidabuzarliklar tarixi va 10 daqiqalik cheklovni boshqarish
          </p>
        </div>
        <Button variant="secondary" onClick={load}>
          <RefreshCw size={15} className="mr-1.5" /> Yangilash
        </Button>
      </div>

      {loading ? (
        <Loader />
      ) : (
        <>
          <Card className="p-5">
            <h2 className="font-bold text-slate-800 mb-3 flex items-center gap-2">
              ⏳ Hozir bloklanganlar ({blockedList.length})
            </h2>
            {blockedList.length === 0 ? (
              <p className="text-sm text-slate-400">
                Hozircha testdan bloklangan o'quvchi yo'q ✅
              </p>
            ) : (
              <div className="space-y-2">
                {blockedList.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between p-3 bg-red-50 border border-red-200 rounded-xl gap-3 flex-wrap"
                  >
                    <div>
                      <p className="font-bold text-sm text-red-900">{b.fullName}</p>
                      <p className="text-xs text-red-700">
                        Blok tugashi: {b.until.toLocaleTimeString('uz-UZ')}
                      </p>
                    </div>
                    <Button
                      onClick={() => unlockStudent(b.id, b.fullName)}
                      className="!py-1.5 !px-3 text-xs"
                    >
                      <Unlock size={14} className="mr-1" /> Blokni ochish
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="font-bold text-slate-800 mb-3 flex items-center gap-2">
              <ShieldAlert size={18} className="text-amber-600" />
              So'nggi qoidabuzarliklar ({violations.length})
            </h2>
            {violations.length === 0 ? (
              <p className="text-sm text-slate-400">Qoidabuzarliklar qayd etilmagan</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {violations.map((v) => (
                  <div key={v.id} className="py-3 flex items-start justify-between gap-4">
                    <div>
                      <p className="font-semibold text-sm text-slate-800">
                        {v.fullName || v.studentId}
                        <span className="ml-2 text-[10px] px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 font-bold">
                          {v.type === 'viktorina_rooms' ? '⚡ Viktorina' : '📝 Test'}
                        </span>
                      </p>
                      <p className="text-xs text-red-600 mt-0.5">{v.reason}</p>
                    </div>
                    <span className="text-xs text-slate-400 whitespace-nowrap">
                      {v.timestamp?.toDate?.().toLocaleString('uz-UZ') || '—'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
      }
