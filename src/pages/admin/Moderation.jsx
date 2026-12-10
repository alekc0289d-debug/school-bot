import { useEffect, useMemo, useRef, useState } from "react";
import {
  collection,
  query,
  orderBy,
  limit,
  onSnapshot,
  doc,
  updateDoc,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
// ⚠️ Firebase fayl yo'lini loyihangizga moslang
import { db } from "../../firebase";

/* ============================================================
   CONSTANTS
============================================================ */
const TABS = [
  { key: "pending",  label: "Kutilayotgan", tone: "amber"   },
  { key: "approved", label: "Tasdiqlangan", tone: "emerald" },
  { key: "rejected", label: "Rad etilgan",  tone: "rose"    },
  { key: "all",      label: "Hammasi",      tone: "slate"   },
];

const TYPES = [
  { key: "all",      label: "Barchasi" },
  { key: "post",     label: "E'lonlar" },
  { key: "comment",  label: "Izohlar" },
  { key: "homework", label: "Uy vazifalari" },
  { key: "report",   label: "Shikoyatlar" },
];

const TYPE_META = {
  post:     { label: "E'lon",          color: "bg-sky-100 text-sky-700 ring-sky-200"          },
  comment:  { label: "Izoh",           color: "bg-violet-100 text-violet-700 ring-violet-200" },
  homework: { label: "Uy vazifasi",    color: "bg-teal-100 text-teal-700 ring-teal-200"       },
  report:   { label: "Shikoyat",       color: "bg-rose-100 text-rose-700 ring-rose-200"       },
  other:    { label: "Boshqa",         color: "bg-slate-100 text-slate-700 ring-slate-200"    },
};

const REJECT_PRESETS = [
  "Spam yoki reklama",
  "Noto'g'ri ma'lumot",
  "Haqoratli tarkib",
  "Takroriy xabar",
];

/* ============================================================
   HELPERS
============================================================ */
const cn = (...xs) => xs.filter(Boolean).join(" ");

function timeAgo(ts) {
  if (!ts) return "—";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  const diff = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diff < 60) return "hozir";
  if (diff < 3600) return `${Math.floor(diff / 60)} daqiqa oldin`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} soat oldin`;
  if (diff < 604800) return `${Math.floor(diff / 86400)} kun oldin`;
  return d.toLocaleDateString("uz-UZ", { day: "numeric", month: "short", year: "numeric" });
}

function initials(name = "") {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase()).join("") || "?";
}

const AVATAR_COLORS = [
  "from-indigo-500 to-violet-500",
  "from-emerald-500 to-teal-500",
  "from-rose-500 to-pink-500",
  "from-amber-500 to-orange-500",
  "from-sky-500 to-blue-500",
];
function avatarGradient(name = "") {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

/* ============================================================
   ICONS (inline SVG — qo'shimcha dependency yo'q)
============================================================ */
const Svg = ({ children, className = "w-5 h-5", sw = 2 }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
       strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round"
       className={className} aria-hidden="true">
    {children}
  </svg>
);
const IcShield  = (p) => <Svg {...p}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></Svg>;
const IcCheck   = (p) => <Svg {...p}><path d="M20 6 9 17l-5-5"/></Svg>;
const IcX       = (p) => <Svg {...p}><path d="M18 6 6 18M6 6l12 12"/></Svg>;
const IcSearch  = (p) => <Svg {...p}><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></Svg>;
const IcInbox   = (p) => <Svg {...p}><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></Svg>;
const IcClock   = (p) => <Svg {...p}><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></Svg>;
const IcSpinner = (p) => <Svg {...p}><path d="M21 12a9 9 0 1 1-6.219-8.56"/></Svg>;
const IcTrash   = (p) => <Svg {...p}><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></Svg>;
const IcAlert   = (p) => <Svg {...p}><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3z"/><path d="M12 9v4M12 17h.01"/></Svg>;
const IcSparkle = (p) => <Svg {...p}><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/></Svg>;

/* ============================================================
   MAIN PAGE
============================================================ */
export default function Moderation() {
  const [all, setAll]           = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState("");
  const [tab, setTab]           = useState("pending");
  const [typeFilter, setType]   = useState("all");
  const [search, setSearch]     = useState("");
  const [selected, setSelected] = useState(new Set());
  const [exiting, setExiting]   = useState(new Set());
  const [busyId, setBusyId]     = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null); // { mode, ids }
  const [toast, setToast]       = useState(null);
  const searchRef = useRef(null);

  /* ---- Firestore realtime (bitta subscription, client filtr) ---- */
  useEffect(() => {
    const q = query(
      collection(db, "moderation"),
      orderBy("createdAt", "desc"),
      limit(300)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setAll(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoading(false);
      },
      (err) => {
        console.error(err);
        setError(
          "Ma'lumot yuklanmadi. Composite index kerak bo'lishi mumkin (status+createdAt). Konsolga qarang."
        );
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  /* ---- Klaviatura: "/" qidiruvga fokus, Esc modal yopadi ---- */
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") setRejectTarget(null);
      if (e.key === "/" && document.activeElement !== searchRef.current) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* ---- Toast auto-hide ---- */
  const showToast = (message, kind = "success") => {
    setToast({ message, kind });
    setTimeout(() => setToast(null), 2800);
  };

  /* ---- Statistika ---- */
  const stats = useMemo(() => ({
    total:    all.length,
    pending:  all.filter((x) => x.status === "pending").length,
    approved: all.filter((x) => x.status === "approved").length,
    rejected: all.filter((x) => x.status === "rejected").length,
  }), [all]);

  /* ---- Filtrlash ---- */
  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter((it) => {
      if (tab !== "all" && it.status !== tab) return false;
      if (typeFilter !== "all" && it.type !== typeFilter) return false;
      if (q) {
        const hay = `${it.title || ""} ${it.content || it.text || ""} ${it.authorName || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [all, tab, typeFilter, search]);

  const allSelected = items.length > 0 && items.every((i) => selected.has(i.id));

  /* ---- Yordamchi: chiqish animatsiyasi ---- */
  const animateExit = async (ids) => {
    setExiting((p) => new Set([...p, ...ids]));
    await new Promise((r) => setTimeout(r, 260));
    setExiting((p) => {
      const n = new Set(p);
      ids.forEach((id) => n.delete(id));
      return n;
    });
  };

  /* ---- Yakka tasdiqlash ---- */
  const approveOne = async (item) => {
    setBusyId(item.id);
    try {
      await animateExit([item.id]);
      await updateDoc(doc(db, "moderation", item.id), {
        status: "approved",
        moderatedAt: serverTimestamp(),
      });
      showToast("Tasdiqlandi ✅");
    } catch (e) {
      showToast("Xatolik: " + e.message, "error");
    } finally {
      setBusyId(null);
    }
  };

  /* ---- Yakka rad etish (modal ochadi) ---- */
  const rejectOne = (item) => setRejectTarget({ mode: "single", ids: [item.id] });

  /* ---- Bulk ---- */
  const bulkApprove = async () => {
    const ids = [...selected];
    if (!ids.length) return;
    setBusyId("__bulk__");
    try {
      await animateExit(ids);
      const batch = writeBatch(db);
      ids.forEach((id) =>
        batch.update(doc(db, "moderation", id), {
          status: "approved",
          moderatedAt: serverTimestamp(),
        })
      );
      await batch.commit();
      setSelected(new Set());
      showToast(`${ids.length} ta tasdiqlandi ✅`);
    } catch (e) {
      showToast("Xatolik: " + e.message, "error");
    } finally {
      setBusyId(null);
    }
  };

  const bulkReject = () => {
    const ids = [...selected];
    if (!ids.length) return;
    setRejectTarget({ mode: "bulk", ids });
  };

  /* ---- Reject modal confirm ---- */
  const confirmReject = async (reason) => {
    const ids = rejectTarget.ids;
    setRejectTarget(null);
    setBusyId("__bulk__");
    try {
      await animateExit(ids);
      const batch = writeBatch(db);
      ids.forEach((id) =>
        batch.update(doc(db, "moderation", id), {
          status: "rejected",
          rejectReason: reason || "Sababsiz",
          moderatedAt: serverTimestamp(),
        })
      );
      await batch.commit();
      setSelected(new Set());
      showToast(ids.length > 1 ? `${ids.length} ta rad etildi` : "Rad etildi", "info");
    } catch (e) {
      showToast("Xatolik: " + e.message, "error");
    } finally {
      setBusyId(null);
    }
  };

  /* ---- Checkbox helpers ---- */
  const toggleSelect = (id) => {
    setSelected((p) => {
      const n = new Set(p);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  };
  const toggleSelectAll = () => {
    setSelected(allSelected ? new Set() : new Set(items.map((i) => i.id)));
  };

  /* ============================================================
     RENDER
  ============================================================ */
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <style>{`
        @keyframes fadeUp { from{opacity:0; transform:translateY(8px)} to{opacity:1; transform:translateY(0)} }
        .anim-fade-up { animation: fadeUp .35s ease-out both; }
        @keyframes scaleIn { from{opacity:0; transform:scale(.96)} to{opacity:1; transform:scale(1)} }
        .anim-scale-in { animation: scaleIn .22s ease-out both; }
      `}</style>

      <div className="max-w-5xl mx-auto px-4 py-6 md:py-10">

        {/* ============ HERO ============ */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-6 md:p-10 text-white shadow-2xl shadow-indigo-500/20">
          <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-white/10 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-fuchsia-300/20 blur-3xl pointer-events-none" />
          <div className="relative flex items-start gap-4">
            <div className="hidden sm:flex w-14 h-14 rounded-2xl bg-white/15 backdrop-blur ring-1 ring-white/30 items-center justify-center shrink-0">
              <IcShield className="w-7 h-7" />
            </div>
            <div className="flex-1">
              <h1 className="text-2xl md:text-4xl font-bold tracking-tight flex items-center gap-2">
                Moderatsiya
                <IcSparkle className="w-6 h-6 text-amber-300" />
              </h1>
              <p className="text-indigo-100/90 mt-1 text-sm md:text-base">
                Kontentni tez ko'rib chiqing, tasdiqlang yoki rad eting.
              </p>
            </div>
          </div>

          {/* Stats */}
          <div className="relative grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
            <StatCard label="Jami"         value={stats.total}    icon={<IcInbox className="w-4 h-4" />}    />
            <StatCard label="Kutilayotgan" value={stats.pending}  icon={<IcClock className="w-4 h-4" />}    tone="amber"   />
            <StatCard label="Tasdiqlangan" value={stats.approved} icon={<IcCheck className="w-4 h-4" />}    tone="emerald" />
            <StatCard label="Rad etilgan"  value={stats.rejected} icon={<IcX className="w-4 h-4" />}        tone="rose"    />
          </div>
        </div>

        {/* ============ TOOLBAR ============ */}
        <div className="mt-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-3 md:p-4">
          <div className="flex flex-col md:flex-row gap-3 md:items-center">
            {/* Tabs */}
            <div className="flex bg-slate-100 rounded-xl p-1 gap-1 overflow-x-auto">
              {TABS.map((t) => {
                const active = tab === t.key;
                const count =
                  t.key === "all" ? stats.total :
                  t.key === "pending" ? stats.pending :
                  t.key === "approved" ? stats.approved : stats.rejected;
                return (
                  <button
                    key={t.key}
                    onClick={() => { setTab(t.key); setSelected(new Set()); }}
                    className={cn(
                      "px-3 py-1.5 text-sm font-medium rounded-lg whitespace-nowrap transition-all",
                      active
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    {t.label}
                    <span className={cn(
                      "ml-1.5 px-1.5 py-0.5 rounded-md text-[11px] font-semibold",
                      active ? "bg-indigo-50 text-indigo-700" : "bg-slate-200/60 text-slate-600"
                    )}>{count}</span>
                  </button>
                );
              })}
            </div>

            {/* Search + type */}
            <div className="flex gap-2 flex-1">
              <div className="relative flex-1">
                <IcSearch className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  ref={searchRef}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Qidirish… ( / )"
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 outline-none transition"
                />
              </div>
              <select
                value={typeFilter}
                onChange={(e) => setType(e.target.value)}
                className="px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 outline-none transition"
              >
                {TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
              </select>
            </div>
          </div>

          {/* Select-all row */}
          {items.length > 0 && (
            <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100">
              <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer select-none">
                <Check checked={allSelected} onChange={toggleSelectAll} />
                Hammasini tanlash ({items.length})
              </label>
              {selected.size > 0 && (
                <span className="text-xs font-medium text-indigo-600">
                  {selected.size} ta tanlandi
                </span>
              )}
            </div>
          )}
        </div>

        {/* ============ BULK BAR ============ */}
        {selected.size > 0 && (
          <div className="sticky top-3 z-20 mt-3 anim-fade-up">
            <div className="flex items-center gap-2 justify-between rounded-2xl bg-slate-900 text-white px-4 py-3 shadow-xl shadow-slate-900/20">
              <div className="text-sm">
                <span className="font-semibold">{selected.size}</span> ta tanlandi
              </div>
              <div className="flex gap-2">
                <button
                  onClick={bulkApprove}
                  disabled={busyId === "__bulk__"}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-sm font-medium disabled:opacity-50 transition flex items-center gap-1.5"
                >
                  <IcCheck className="w-4 h-4" /> Tasdiqlash
                </button>
                <button
                  onClick={bulkReject}
                  disabled={busyId === "__bulk__"}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-sm font-medium disabled:opacity-50 transition flex items-center gap-1.5"
                >
                  <IcX className="w-4 h-4" /> Rad etish
                </button>
                <button
                  onClick={() => setSelected(new Set())}
                  className="px-2 py-1.5 rounded-lg hover:bg-white/10 text-sm transition"
                >
                  Bekor
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============ CONTENT ============ */}
        <div className="mt-4">
          {loading && <SkeletonList />}

          {!loading && error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 flex gap-3">
              <IcAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-sm text-rose-800">
                <p className="font-semibold mb-1">Yuklab bo'lmadi</p>
                <p>{error}</p>
              </div>
            </div>
          )}

          {!loading && !error && items.length === 0 && (
            <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center">
              <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-100 to-violet-100 flex items-center justify-center mb-4">
                <IcInbox className="w-8 h-8 text-indigo-500" />
              </div>
              <p className="font-semibold text-slate-800">Hech narsa topilmadi</p>
              <p className="text-sm text-slate-500 mt-1">
                {search || typeFilter !== "all"
                  ? "Filtrlarni o'zgartiring yoki qidiruvni tozalang."
                  : "Bu bo'limda hozircha kontent yo'q."}
              </p>
            </div>
          )}

          {!loading && !error && items.length > 0 && (
            <ul className="space-y-3">
              {items.map((it) => (
                <ModerationCard
                  key={it.id}
                  item={it}
                  selected={selected.has(it.id)}
                  onToggle={() => toggleSelect(it.id)}
                  onApprove={() => approveOne(it)}
                  onReject={() => rejectOne(it)}
                  busy={busyId === it.id || busyId === "__bulk__"}
                  exiting={exiting.has(it.id)}
                />
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* ============ REJECT MODAL ============ */}
      {rejectTarget && (
        <RejectModal
          count={rejectTarget.ids.length}
          onCancel={() => setRejectTarget(null)}
          onConfirm={confirmReject}
        />
      )}

      {/* ============ TOAST ============ */}
      {toast && <Toast kind={toast.kind} message={toast.message} />}
    </div>
  );
}

/* ============================================================
   SUBCOMPONENTS
============================================================ */

function StatCard({ label, value, icon, tone = "indigo" }) {
  const tones = {
    indigo:  "bg-indigo-400/20 text-indigo-50",
    amber:   "bg-amber-400/25 text-amber-50",
    emerald: "bg-emerald-400/25 text-emerald-50",
    rose:    "bg-rose-400/25 text-rose-50",
  };
  return (
    <div className="rounded-2xl bg-white/10 backdrop-blur ring-1 ring-white/20 p-3">
      <div className="flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-wider text-white/70 font-semibold">{label}</span>
        <span className={cn("w-7 h-7 rounded-lg flex items-center justify-center", tones[tone])}>{icon}</span>
      </div>
      <div className="text-2xl md:text-3xl font-bold mt-1 tabular-nums">{value}</div>
    </div>
  );
}

function Check({ checked, onChange, indeterminate = false }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked || indeterminate ? "true" : "false"}
      onClick={onChange}
      className={cn(
        "w-5 h-5 rounded-md border transition-all flex items-center justify-center",
        checked || indeterminate
          ? "bg-indigo-600 border-indigo-600 text-white"
          : "bg-white border-slate-300 hover:border-indigo-400"
      )}
    >
      {checked && <IcCheck className="w-3.5 h-3.5" sw={3} />}
      {indeterminate && !checked && <span className="w-2 h-0.5 bg-white rounded" />}
    </button>
  );
}

function ModerationCard({ item, selected, onToggle, onApprove, onReject, busy, exiting }) {
  const meta = TYPE_META[item.type] || TYPE_META.other;
  const isPending = item.status === "pending";
  return (
    <li
      className={cn(
        "group relative rounded-2xl border bg-white p-4 md:p-5 transition-all duration-300",
        selected ? "border-indigo-300 ring-4 ring-indigo-100" : "border-slate-200 hover:border-slate-300 hover:shadow-md",
        exiting && "opacity-0 scale-95 -translate-x-2 pointer-events-none"
      )}
    >
      <div className="flex gap-3">
        {isPending && (
          <div className="pt-1">
            <Check checked={selected} onChange={onToggle} />
          </div>
        )}

        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={cn("text-[11px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-md ring-1", meta.color)}>
                {meta.label}
              </span>
              {item.authorName && (
                <div className="flex items-center gap-1.5">
                  <div className={cn("w-6 h-6 rounded-full bg-gradient-to-br text-white text-[10px] font-bold flex items-center justify-center", avatarGradient(item.authorName))}>
                    {initials(item.authorName)}
                  </div>
                  <span className="text-xs text-slate-600 font-medium">{item.authorName}</span>
                </div>
              )}
              {isPending && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                  kutmoqda
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 text-[11px] text-slate-400 whitespace-nowrap">
              <IcClock className="w-3.5 h-3.5" />
              {timeAgo(item.createdAt)}
            </div>
          </div>

          {/* Body */}
          {item.title && (
            <h3 className="font-semibold text-slate-900 mt-2">{item.title}</h3>
          )}
          <p className="text-sm text-slate-700 mt-1 whitespace-pre-wrap line-clamp-3">
            {item.content || item.text || "(kontent yo'q)"}
          </p>

          {item.status === "rejected" && item.rejectReason && (
            <div className="mt-3 text-xs rounded-lg bg-rose-50 text-rose-700 border border-rose-100 px-3 py-2">
              <span className="font-semibold">Sabab:</span> {item.rejectReason}
            </div>
          )}

          {/* Actions */}
          {isPending && (
            <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-slate-100">
              <button
                onClick={onApprove}
                disabled={busy}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium transition disabled:opacity-50 flex items-center gap-1.5"
              >
                {busy ? <IcSpinner className="w-4 h-4 animate-spin" /> : <IcCheck className="w-4 h-4" />}
                Tasdiqlash
              </button>
              <button
                onClick={onReject}
                disabled={busy}
                className="px-3 py-1.5 rounded-lg bg-white text-rose-600 border border-rose-200 hover:bg-rose-50 text-sm font-medium transition disabled:opacity-50 flex items-center gap-1.5"
              >
                <IcX className="w-4 h-4" />
                Rad etish
              </button>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

function RejectModal({ count, onCancel, onConfirm }) {
  const [reason, setReason] = useState("");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 anim-fade-up"
         role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative w-full max-w-md rounded-2xl bg-white shadow-2xl anim-scale-in">
        <div className="p-5 border-b border-slate-100 flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
            <IcAlert className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900">
              {count > 1 ? `${count} ta yozuvni rad etish` : "Yozuvni rad etish"}
            </h3>
            <p className="text-sm text-slate-500 mt-0.5">Sababni tanlang yoki yozing.</p>
          </div>
        </div>
        <div className="p-5 space-y-3">
          <div className="flex flex-wrap gap-2">
            {REJECT_PRESETS.map((r) => (
              <button
                key={r}
                onClick={() => setReason(r)}
                className={cn(
                  "px-3 py-1.5 text-xs rounded-full border transition",
                  reason === r
                    ? "bg-rose-600 text-white border-rose-600"
                    : "bg-white text-slate-700 border-slate-200 hover:border-rose-300 hover:text-rose-600"
                )}
              >
                {r}
              </button>
            ))}
          </div>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            placeholder="Yoki o'zingizning sababingizni yozing…"
            className="w-full text-sm rounded-xl border border-slate-200 px-3 py-2 focus:border-rose-400 focus:ring-4 focus:ring-rose-100 outline-none transition resize-none"
          />
        </div>
        <div className="p-4 border-t border-slate-100 flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium rounded-lg text-slate-700 hover:bg-slate-100 transition"
          >
            Bekor qilish
          </button>
          <button
            onClick={() => onConfirm(reason.trim())}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-rose-600 hover:bg-rose-500 text-white transition flex items-center gap-1.5"
          >
            <IcTrash className="w-4 h-4" />
            Rad etish
          </button>
        </div>
      </div>
    </div>
  );
}

function Toast({ message, kind }) {
  const map = {
    success: "bg-emerald-600",
    error:   "bg-rose-600",
    info:    "bg-slate-900",
  };
  return (
    <div className={cn(
      "fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-xl text-white text-sm font-medium shadow-2xl anim-fade-up",
      map[kind] || map.info
    )}>
      {message}
    </div>
  );
}

function SkeletonList() {
  return (
    <ul className="space-y-3">
      {[1, 2, 3, 4].map((i) => (
        <li key={i} className="rounded-2xl border border-slate-200 bg-white p-4 md:p-5 animate-pulse">
          <div className="flex gap-3">
            <div className="w-5 h-5 rounded-md bg-slate-200" />
            <div className="flex-1 space-y-2">
              <div className="h-3 w-24 bg-slate-200 rounded" />
              <div className="h-4 w-2/3 bg-slate-200 rounded" />
              <div className="h-3 w-full bg-slate-200 rounded" />
              <div className="h-3 w-4/5 bg-slate-200 rounded" />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
