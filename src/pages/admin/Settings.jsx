import { useEffect, useState } from 'react';
import { Save, Snowflake, AlertTriangle } from 'lucide-react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import toast from 'react-hot-toast';
import { usePageTitle } from '../../hooks/usePageTitle';
import { db } from '../../services/firebase';
import { useAuth } from '../../contexts/AuthContext';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export default function Settings() {
  usePageTitle('Sozlamalar', '⚙️');
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    className: '9-A',
    classGroupId: '',
    curatorName: '',
    curatorPhone: '',
    adminName: '',
    adminPhone: '',
    schoolName: 'Maktab',
    schoolPhone: '',
    // Ta'til boshqaruvi
    holidayEnabled: true,
    holidayStart: '',
    holidayEnd: '',
    // To'lov va Jarima boshqaruvi
    monthlyFee: 2000,
    penaltyEnabled: true,
    penaltyAmount: 20000,
    penaltyDeadline: '',
    termsUrl: 'https://school-65-uz.netlify.app/terms',
  });

  useEffect(() => {
    getDoc(doc(db, 'settings', 'general'))
      .then((snap) => {
        if (snap.exists()) {
          setForm((prev) => ({ ...prev, ...snap.data() }));
        }
      })
      .catch(console.error);
  }, []);

  const handle = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const save = async (e) => {
    e.preventDefault();
    if (form.holidayStart && form.holidayEnd && form.holidayStart > form.holidayEnd) {
      toast.error("Ta'til tugash sanasi boshlanish sanasidan oldin bo'lmasin");
      return;
    }
    setSaving(true);
    try {
      await setDoc(
        doc(db, 'settings', 'general'),
        {
          ...form,
          monthlyFee: Number(form.monthlyFee) || 2000,
          penaltyAmount: Number(form.penaltyAmount) || 20000,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      toast.success('Sozlamalar saqlandi ✅');
    } catch {
      toast.error('Saqlashda xato');
    } finally {
      setSaving(false);
    }
  };

  const today = todayIso();
  const isHolidayNow =
    Boolean(form.holidayEnabled) &&
    Boolean(form.holidayStart) &&
    Boolean(form.holidayEnd) &&
    today >= form.holidayStart &&
    today <= form.holidayEnd;

  return (
    <div className="space-y-6 max-w-3xl animate-slide-up">
      <h1 className="text-2xl font-extrabold text-slate-800">⚙️ Sozlamalar</h1>

      <form onSubmit={save} className="space-y-6">
        {/* TA'TIL VAQTI BOSHQARUVI */}
        <Card className="p-6 !border-sky-300">
          <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
            <h2 className="font-bold text-slate-800 flex items-center gap-2">
              <Snowflake size={18} className="text-sky-600" />
              Ta'til vaqti (Jadval va Baho yuborishni to'xtatish)
            </h2>
            <span
              className={`text-xs font-bold px-3 py-1 rounded-full ${
                isHolidayNow
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {isHolidayNow ? "❄️ Ta'til hozir FAOL (jadval/baho bormaydi)" : "📚 Oddiy o'qish rejimi"}
            </span>
          </div>

          <p className="text-xs text-slate-500 mb-4 leading-relaxed">
            Ta'til sanalari oralig'ida bot sinf guruhiga dars jadvalini ham, soat 13:00 dagi
            kunlik baholarni ham yubormaydi — ustoz va ota-onalar bezovta qilinmaydi.
          </p>

          <label className="flex items-center gap-2.5 mb-4 cursor-pointer text-sm font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(form.holidayEnabled)}
              onChange={(e) => handle('holidayEnabled', e.target.checked)}
              className="w-4 h-4 accent-sky-600"
            />
            Ta'til rejimini belgilangan sanalarda avtomatik yoqish
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Ta'til boshlanish sanasi"
              type="date"
              value={form.holidayStart || ''}
              onChange={(e) => handle('holidayStart', e.target.value)}
            />
            <Input
              label="Ta'til tugash sanasi"
              type="date"
              value={form.holidayEnd || ''}
              onChange={(e) => handle('holidayEnd', e.target.value)}
            />
          </div>

          {(form.holidayStart || form.holidayEnd) && (
            <button
              type="button"
              onClick={() => {
                handle('holidayStart', '');
                handle('holidayEnd', '');
              }}
              className="mt-3 text-xs font-semibold text-red-600 hover:underline"
            >
              Ta'til sanalarini tozalash
            </button>
          )}
        </Card>

        {/* JARIMA VA SHARTLAR BOSHQARUVI */}
        <Card className="p-6 !border-amber-200">
          <h2 className="font-bold text-slate-800 mb-3 flex items-center gap-2">
            <AlertTriangle size={18} className="text-amber-600" />
            Oy oxiri Jarima va Shartlar nazorati
          </h2>
          <p className="text-xs text-slate-500 mb-4 leading-relaxed">
            Oyning oxirgi kunida (soat 18:00 da) to'lov qilmagan o'quvchi va ota-onasining
            shaxsiy chatiga foydalanuvchi shartlari buzilgani va jarima haqida xabar yuboriladi.
          </p>

          <label className="flex items-center gap-2.5 mb-4 cursor-pointer text-sm font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(form.penaltyEnabled)}
              onChange={(e) => handle('penaltyEnabled', e.target.checked)}
              className="w-4 h-4 accent-amber-600"
            />
            Oy oxirida avtomatik jarima xabarnomasini yoqish
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Oylik to'lov (so'm)"
              type="number"
              value={form.monthlyFee}
              onChange={(e) => handle('monthlyFee', e.target.value)}
            />
            <Input
              label="Jarima summasi (so'm)"
              type="number"
              value={form.penaltyAmount}
              onChange={(e) => handle('penaltyAmount', e.target.value)}
            />
            <Input
              label="Jarima / To'lov oxirgi sanasi"
              type="date"
              value={form.penaltyDeadline || ''}
              onChange={(e) => handle('penaltyDeadline', e.target.value)}
            />
          </div>

          <div className="mt-4">
            <Input
              label="Sayt foydalanuvchi shartlari havolasi"
              value={form.termsUrl || ''}
              onChange={(e) => handle('termsUrl', e.target.value)}
              placeholder="https://school-65-uz.netlify.app/terms"
            />
          </div>
        </Card>

        {/* SINF VA GURUH */}
        <Card className="p-6">
          <h2 className="font-bold text-slate-800 mb-4">🏫 Sinf va guruh</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Sinf nomi"
              value={form.className}
              onChange={(e) => handle('className', e.target.value)}
              placeholder="9-A"
            />
            <Input
              label="Sinf Telegram guruh ID"
              value={form.classGroupId}
              onChange={(e) => handle('classGroupId', e.target.value)}
              placeholder="-1001234567890"
            />
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="font-bold text-slate-800 mb-4">👩‍🏫 Sinf rahbari</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Ism-familiya"
              value={form.curatorName}
              onChange={(e) => handle('curatorName', e.target.value)}
              placeholder="Rahimova M.T."
            />
            <Input
              label="Telefon"
              value={form.curatorPhone}
              onChange={(e) => handle('curatorPhone', e.target.value)}
              placeholder="+998 90 123 45 67"
            />
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="font-bold text-slate-800 mb-4">👨‍💼 Admin</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Ism-familiya"
              value={form.adminName}
              onChange={(e) => handle('adminName', e.target.value)}
            />
            <Input
              label="Telefon"
              value={form.adminPhone}
              onChange={(e) => handle('adminPhone', e.target.value)}
              placeholder="+998 90 123 45 67"
            />
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="font-bold text-slate-800 mb-4">🏢 Maktab</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Maktab nomi"
              value={form.schoolName}
              onChange={(e) => handle('schoolName', e.target.value)}
            />
            <Input
              label="Maktab telefoni"
              value={form.schoolPhone}
              onChange={(e) => handle('schoolPhone', e.target.value)}
            />
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="font-bold text-slate-800 mb-3">👤 Profil</h2>
          <div className="text-sm space-y-1">
            <p><span className="text-slate-500">Email:</span> <strong>{user?.email}</strong></p>
            <p><span className="text-slate-500">Rol:</span> <strong>Administrator</strong></p>
          </div>
        </Card>

        <Button type="submit" disabled={saving}>
          <Save size={16} className="inline mr-1.5" />
          {saving ? 'Saqlanmoqda...' : 'Barcha sozlamalarni saqlash'}
        </Button>
      </form>
    </div>
  );
}
