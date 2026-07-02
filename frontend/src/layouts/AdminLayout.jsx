import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { LayoutDashboard, Building2, Settings, LogOut, ShieldCheck } from 'lucide-react';
import ZettoMark from '../components/brand/ZettoMark';
import ThemeControls from '../components/ui/ThemeControls';
import { cn } from '../utils/cn';

export default function AdminLayout({ children }) {
  const { signOut, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const menuItems = [
    { label: 'Dashboard', icon: LayoutDashboard, path: '/admin/dashboard' },
    { label: 'Marmorarias', icon: Building2, path: '/admin/marmorarias' },
    { label: 'Configurações', icon: Settings, path: '/admin/settings' },
  ];

  return (
    <div className="flex h-full bg-background text-foreground">
      {/* Sidebar */}
      <aside className="w-64 shrink-0 border-r border-border bg-surface flex flex-col">
        <div className="p-6 flex items-center gap-2.5">
          <ZettoMark className="size-8 text-foreground" />
          <div>
            <p className="font-semibold tracking-tight text-[17px] leading-none">zetto</p>
            <p className="mt-1.5 inline-flex items-center gap-1 text-[9px] uppercase tracking-[0.18em] text-accent">
              <ShieldCheck className="size-2.5" /> Admin
            </p>
          </div>
        </div>

        <nav className="flex-1 px-4 py-4 space-y-1">
          {menuItems.map((item) => {
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors',
                  active
                    ? 'bg-surface-muted text-accent'
                    : 'text-muted-foreground hover:bg-surface-muted hover:text-foreground'
                )}
              >
                <item.icon size={18} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Tema</span>
            <ThemeControls size="sm" />
          </div>
          <div className="flex items-center gap-3 p-2">
            <div className="size-9 rounded-full bg-accent/15 text-accent grid place-items-center font-semibold text-sm">
              {user?.name?.[0]?.toUpperCase() || 'A'}
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-semibold truncate">{user?.name}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={() => {
              signOut();
              navigate('/login');
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 text-destructive hover:bg-destructive/10 rounded-md transition-colors font-medium text-sm"
          >
            <LogOut size={18} />
            Sair do Painel
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
