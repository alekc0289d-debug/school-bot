import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Plus, Trash2, Search } from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
} from 'firebase/firestore';
import toast from 'react-hot-toast';
import { usePageTitle } from '../../hooks/usePageTitle';
import { db } from '../../services/firebase';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import Loader from '../../components/ui/Loader';

function todayStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export default function Homework() {
  usePageTitle('Uy vazifalari', '📚');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');

  const [form, setForm] = useState({
    subject: '',
    task: '',
    date: todayStr(),
    classId: '9-A',
  });

  const load = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, 'homework'));
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      setItems(list);
    } catch {
      toast.error("Uy vazifalarini yuklab bo'lmadi");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.subject.trim() || !form.task.trim()) {
      toast.error('Fan va vazifa matni majburiy');
      return;
    }
    setSaving(true);
    try {
      await addDoc(collection(db, 'homework'), {
        subject: form.subject.trim(),
        task: form.task.trim(),
        date: form.date || todayStr(),
        classId: form.classId.trim() || '9-A',
        source: 'admin',
        createdAt: serverTimestamp(),
      });
      toast.success("Uy vazifasi qo'shildi ✅");
      setModalOpen(false);
      setForm({ subject: '', task: '', date: todayStr(), classId: '9-A' });
      load();
    } catch {
      toast.error('Saqlashda xatolik');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Ushbu uy vazifasini o'chirasizmi?")) return;
    try {
      await deleteDoc(doc(db, 'homework', id));
      toast.success("O'chirildi");
      load();
    } catch {
      toast.error("O'chirishda xato");
    }
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return items.filter((it) => {
      if (sourceFilter === 'emaktab' && it.source !== 'emaktab') return false;
      if (sourceFilter === 'admin' && it.source === 'emaktab') return false;
      if (q) {
        const hay = `${it.subject || ''} ${it.task || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, search, sourceFilter]);

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800">
            📚 Uy vazifalari
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            eMaktab'dan avtomatik sinxronlangan va qo'lda qo'shilgan vazifalar
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus size={16} className="mr-1.5" /> Yangi vazifa
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Fan yoki vazifa matni..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-sky-200 rounded-xl text-sm outline-none"
          />
        </div>
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="px-4 py-2.5 bg-white border border-sky-200 rounded-xl text-sm outline-none"
        >
          <option value="all">Manba: hammasi</option>
          <option value="emaktab">eMaktab (avtomatik)</option>
          <option value="admin">Admin (qo'lda)</option>
        </select>
      </div>

      {loading ? (
        <Loader />
      ) : filtered.length === 0 ? (
        <Card className="p-12 text-center">
          <BookOpen size={44} className="mx-auto text-slate-300 mb-3" />
          <p className="text-slate-500 text-sm">Uy vazifalari hozircha yo'q</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((h) => (
            <Card key={h.id} hover className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-1.5">
                    <h3 className="font-bold text-slate-800">{h.subject}</h3>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        h.source === 'emaktab'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-sky-50 text-sky-700'
                      }`}
                    >
                      {h.source === 'emaktab' ? 'eMaktab' : 'Admin'}
                    </span>
                    <span className="text-xs text-slate-400">{h.date || '—'}</span>
                  </div>
                  <p className="text-sm text-slate-700 whitespace-pre-wrap">{h.task}</p>
                </div>
                <button
                  onClick={() => handleDelete(h.id)}
                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Yangi uy vazifasi">
        <form onSubmit={handleSave} className="space-y-4">
          <Input
            label="Fan nomi *"
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            placeholder="Algebra"
            required
          />
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              Vazifa matni *
            </label>
            <textarea
              value={form.task}
              onChange={(e) => setForm({ ...form, task: e.target.value })}
              placeholder="125-bet, 14–18-misollar..."
              required
              className="w-full px-4 py-2.5 border border-sky-200 rounded-xl text-sm outline-none min-h-[100px]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Sana"
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
            />
            <Input
              label="Sinf"
              value={form.classId}
              onChange={(e) => setForm({ ...form, classId: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Bekor qilish
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saqlanmoqda...' : 'Saqlash'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
