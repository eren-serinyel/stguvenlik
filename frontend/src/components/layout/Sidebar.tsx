import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Package, Tag, Receipt, FolderOpen,
  Users, FileText, BriefcaseBusiness, Settings, LogOut, Shield, ChevronRight, History,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { cn } from '@/lib/utils';

const navItems = [
  { label: 'Dashboard', icon: LayoutDashboard, to: '/dashboard' },
  { label: 'Ürünler', icon: Package, to: '/products' },
  { label: 'Kategoriler', icon: Tag, to: '/product-categories' },
  { label: 'Giderler', icon: Receipt, to: '/expenses' },
  { label: 'Gider Kategorileri', icon: FolderOpen, to: '/expense-categories' },
  { label: 'Müşteriler', icon: Users, to: '/customers' },
  { label: 'Teklifler', icon: FileText, to: '/quotes' },
  { label: 'İşler', icon: BriefcaseBusiness, to: '/service-jobs' },
  { label: 'Loglar', icon: History, to: '/activity-logs' },
  { label: 'Ayarlar', icon: Settings, to: '/settings' },
];

interface SidebarProps {
  onClose?: () => void;
}

export default function Sidebar({ onClose }: SidebarProps) {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex h-full flex-col bg-[#1e3a5f] text-white">
      {/* Logo */}
      <div className="flex items-center gap-3 px-6 py-5 border-b border-white/10">
        <Shield className="h-8 w-8 text-blue-300" />
        <div>
          <div className="font-bold text-lg leading-tight">ST Güvenlik</div>
          <div className="text-xs text-blue-200 opacity-80">Yönetim Sistemi</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onClose}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                isActive
                  ? 'bg-white/20 text-white'
                  : 'text-blue-100 hover:bg-white/10 hover:text-white',
              )
            }
          >
            <item.icon className="h-5 w-5 flex-shrink-0" />
            <span>{item.label}</span>
            <ChevronRight className="ml-auto h-4 w-4 opacity-40" />
          </NavLink>
        ))}
      </nav>

      {/* User */}
      <div className="border-t border-white/10 px-4 py-4">
        <div className="flex items-center gap-3 mb-3">
          <div className="h-8 w-8 rounded-full bg-blue-400 flex items-center justify-center text-sm font-bold">
            {user?.name?.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium truncate">{user?.name}</div>
            <div className="text-xs text-blue-200 truncate">{user?.email}</div>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-2 px-3 py-2 text-sm text-blue-100 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Çıkış Yap
        </button>
      </div>
    </div>
  );
}
