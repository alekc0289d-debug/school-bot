import {
  LayoutDashboard,
  Users,
  ClipboardList,
  Calendar,
  Megaphone,
  ShieldAlert,
  RefreshCw,
  Trophy,
  Settings,
  CheckSquare,
  BookOpen,
  Wallet,
  ShieldCheck,
} from 'lucide-react';
import { ROLES } from './roles';

export const MENU_ITEMS = [
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, emoji: '❄️', roles: [ROLES.ADMIN] },
  { path: '/students', label: "O'quvchilar", icon: Users, emoji: '👥', roles: [ROLES.ADMIN] },
  { path: '/grades', label: 'Baholar', icon: ClipboardList, emoji: '📊', roles: [ROLES.ADMIN] },
  { path: '/attendance', label: 'Davomat', icon: CheckSquare, emoji: '📔', roles: [ROLES.ADMIN] },
  { path: '/homework', label: 'Uy vazifalari', icon: BookOpen, emoji: '📚', roles: [ROLES.ADMIN] },
  { path: '/payments', label: "To'lovlar (G'azna)", icon: Wallet, emoji: '💰', roles: [ROLES.ADMIN] },
  { path: '/schedule', label: 'Jadval', icon: Calendar, emoji: '📅', roles: [ROLES.ADMIN] },
  { path: '/rating', label: 'Reyting', icon: Trophy, emoji: '🏆', roles: [ROLES.ADMIN] },
  { path: '/announcements', label: "E'lonlar", icon: Megaphone, emoji: '📢', roles: [ROLES.ADMIN] },
  { path: '/moderation', label: 'Test nazorati', icon: ShieldCheck, emoji: '🛡️', roles: [ROLES.ADMIN] },
  { path: '/captcha', label: 'Captcha navbati', icon: ShieldAlert, emoji: '🔐', roles: [ROLES.ADMIN] },
  { path: '/sync', label: 'Sync tarixi', icon: RefreshCw, emoji: '🔄', roles: [ROLES.ADMIN] },
  { path: '/settings', label: 'Sozlamalar', icon: Settings, emoji: '⚙️', roles: [ROLES.ADMIN] },
];
