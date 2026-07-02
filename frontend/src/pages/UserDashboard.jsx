import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import ThemeControls from '../components/ui/ThemeControls';
import ZettoMark from '../components/brand/ZettoMark';
import StoneIcon from '../components/brand/StoneIcon';
import ReviewIcon from '../components/brand/ReviewIcon';
import StoneManager from '../components/StoneManager';
import PremiumDashboard from '../components/PremiumDashboard';
import QuoteManager from '../components/QuoteManager';
import ServiceManager from '../components/ServiceManager';
import QuoteHistory from '../components/QuoteHistory';
import MarmorariaProfile from '../components/MarmorariaProfile';
import Reports from '../components/Reports';
import SettingsPage from '../components/Settings';
import Reviews from '../components/Reviews';
import RevenueDetail from '../components/TotalDetail';
import Clients from '../components/ClientDetail';
import CalendarComponent from '../components/Calendar';
import {
  LayoutDashboard,
  FileBarChart,
  Wrench,
  PlusCircle,
  History,
  UserCircle,
  Settings as SettingsIcon,
  Users,
  CalendarDays,
  PieChart,
  Search,
  Bell,
  LogOut,
  Menu,
  FileText,
  Gem,
  Plus,
} from 'lucide-react';
import { cn } from '../utils/cn';

const navSections = [
  {
    title: 'Gerenciamento',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'relatorios', label: 'Relatórios', icon: FileBarChart },
    ],
  },
  {
    title: 'Catálogo',
    items: [
      { id: 'pedras', label: 'Pedras', icon: StoneIcon },
      { id: 'servicos', label: 'Serviços', icon: Wrench },
    ],
  },
  {
    title: 'Orçamentos',
    items: [
      { id: 'novo', label: 'Novo', icon: PlusCircle },
      { id: 'historico', label: 'Histórico', icon: History },
    ],
  },
  {
    title: 'Administração',
    items: [
      { id: 'perfil', label: 'Perfil da Marmoraria', icon: UserCircle },
      { id: 'configuracoes', label: 'Configurações', icon: SettingsIcon },
    ],
  },
  {
    title: 'Extras',
    items: [
      { id: 'clientes', label: 'Clientes', icon: Users },
      { id: 'calendario', label: 'Calendário', icon: CalendarDays },
      { id: 'receita', label: 'Detalhe de Receita', icon: PieChart },
      { id: 'reviews', label: 'Reviews', icon: ReviewIcon },
    ],
  },
];

const allItems = navSections.flatMap((s) => s.items);

function formatTime(date) {
  const diff = Date.now() - new Date(date).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Agora';
  if (minutes < 60) return `${minutes}m atrás`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h atrás`;
  return `${Math.floor(hours / 24)}d atrás`;
}

export default function UserDashboard() {
  const { user, signOut } = useAuth();
  const [activeMenu, setActiveMenu] = useState('dashboard');
  const [collapsed, setCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [readIds, setReadIds] = useState(() => new Set());

  // Notificações reais: derivadas dos orçamentos mais recentes.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await api.get('/marmoraria/quotes');
        if (!active) return;
        const quotes = (res.data?.data || [])
          .slice()
          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
          .slice(0, 6)
          .map((q) => ({
            id: q.id,
            title: `Orçamento · ${q.client || 'Cliente'}`,
            message: `R$ ${parseFloat(q.total || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} — ${q.status || 'PENDENTE'}`,
            time: q.created_at || new Date().toISOString(),
          }));
        setNotifications(quotes);
      } catch {
        /* silencioso — notificações são best-effort */
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const unreadCount = notifications.filter((n) => !readIds.has(n.id)).length;

  // Busca global (clientes / pedras / serviços)
  useEffect(() => {
    const t = setTimeout(() => {
      if (searchQuery.trim()) handleGlobalSearch();
      else {
        setShowSearchResults(false);
        setSearchResults([]);
      }
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery]);

  async function handleGlobalSearch() {
    setLoadingSearch(true);
    try {
      const [quotesRes, stonesRes, servicesRes] = await Promise.all([
        api.get('/marmoraria/quotes'),
        api.get('/marmoraria/stones'),
        api.get('/marmoraria/services'),
      ]);
      const q = searchQuery.toLowerCase();
      const results = [];
      (quotesRes.data.data || []).forEach((quote) => {
        if (quote.client?.toLowerCase().includes(q))
          results.push({ type: 'Orçamento', title: quote.client, subtitle: `R$ ${parseFloat(quote.total || 0).toFixed(2)}`, icon: FileText, target: 'historico' });
      });
      (stonesRes.data.data || []).forEach((stone) => {
        if (stone.name?.toLowerCase().includes(q) || stone.type?.toLowerCase().includes(q))
          results.push({ type: 'Pedra', title: stone.name, subtitle: stone.type, icon: Gem, target: 'pedras' });
      });
      (servicesRes.data.data || []).forEach((service) => {
        if (service.name?.toLowerCase().includes(q))
          results.push({ type: 'Serviço', title: service.name, subtitle: `R$ ${parseFloat(service.price || 0).toFixed(2)}`, icon: Wrench, target: 'servicos' });
      });
      setSearchResults(results);
      setShowSearchResults(true);
    } catch (error) {
      console.error('Erro na busca:', error);
    } finally {
      setLoadingSearch(false);
    }
  }

  const initials = useMemo(() => (user?.name || 'Marmoraria').slice(0, 2).toUpperCase(), [user]);
  const activeLabel = allItems.find((i) => i.id === activeMenu)?.label || 'Dashboard';

  const content = {
    dashboard: <PremiumDashboard onNavigate={setActiveMenu} />,
    relatorios: <Reports />,
    pedras: <StoneManager />,
    servicos: <ServiceManager />,
    novo: <QuoteManager onSaved={() => setActiveMenu('historico')} />,
    historico: <QuoteHistory onNew={() => setActiveMenu('novo')} />,
    perfil: <MarmorariaProfile />,
    configuracoes: <SettingsPage />,
    clientes: <Clients />,
    calendario: <CalendarComponent />,
    receita: <RevenueDetail />,
    reviews: <Reviews />,
  };

  return (
    <div className="flex h-full bg-background text-foreground">
      {/* ===== Sidebar ===== */}
      <aside
        className={cn(
          'shrink-0 border-r border-border bg-surface flex flex-col transition-all duration-300',
          collapsed ? 'w-[76px]' : 'w-64'
        )}
      >
        <div className="p-5 flex items-center gap-2.5 overflow-hidden">
          <ZettoMark className="size-8 shrink-0 text-foreground" />
          {!collapsed && (
            <div className="overflow-hidden">
              <p className="font-semibold tracking-tight text-[17px] leading-none">zetto</p>
              <p className="text-[9px] uppercase tracking-[0.18em] text-muted-foreground mt-1.5">Orçamentos</p>
            </div>
          )}
        </div>

        <nav className="flex-1 px-3 pb-4 overflow-y-auto">
          {navSections.map((section) => (
            <div key={section.title} className="mb-1">
              {!collapsed && (
                <div className="text-[10px] font-semibold text-muted-foreground/70 uppercase tracking-widest px-2 py-3">
                  {section.title}
                </div>
              )}
              <div className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeMenu === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveMenu(item.id)}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        'w-full flex items-center gap-3 px-3 py-2 rounded-md font-medium text-sm transition-colors',
                        collapsed && 'justify-center',
                        active
                          ? 'bg-surface-muted text-accent'
                          : 'text-muted-foreground hover:bg-surface-muted hover:text-foreground'
                      )}
                    >
                      <Icon className="size-4 shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-border">
          <button
            onClick={() => setActiveMenu('perfil')}
            className={cn('flex items-center gap-3 p-2 w-full rounded-md hover:bg-surface-muted transition-colors', collapsed && 'justify-center')}
          >
            <div className="size-9 shrink-0 rounded-full bg-accent/15 text-accent grid place-items-center font-semibold text-sm">
              {initials}
            </div>
            {!collapsed && (
              <div className="overflow-hidden text-left">
                <p className="text-sm font-semibold truncate">{user?.name || 'Marmoraria'}</p>
                <p className="text-xs text-muted-foreground truncate">Painel da marmoraria</p>
              </div>
            )}
          </button>
        </div>
      </aside>

      {/* ===== Main ===== */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Header */}
        <header className="h-16 bg-surface border-b border-border flex items-center justify-between gap-3 px-4 sm:px-6 shrink-0">
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="p-2 -ml-2 text-muted-foreground hover:text-foreground rounded-md hover:bg-surface-muted transition-colors"
            aria-label="Alternar menu"
          >
            <Menu className="size-5" />
          </button>

          <div className="flex-1 max-w-md relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => searchResults.length && setShowSearchResults(true)}
              placeholder="Buscar clientes, pedras, orçamentos…"
              className="w-full pl-10 pr-4 py-2 bg-surface-muted rounded-full text-sm placeholder:text-muted-foreground/70 focus:ring-2 focus:ring-accent/30 outline-none"
            />
            {showSearchResults && (
              <>
                <button aria-label="Fechar" onClick={() => setShowSearchResults(false)} className="fixed inset-0 z-30" />
                <div className="absolute top-full left-0 right-0 mt-2 bg-popover rounded-xl shadow-xl border border-border overflow-hidden z-40 max-h-80 overflow-y-auto">
                  {loadingSearch ? (
                    <div className="p-6 text-center text-sm text-muted-foreground">Buscando…</div>
                  ) : searchResults.length ? (
                    searchResults.map((r, idx) => (
                      <button
                        key={idx}
                        onClick={() => {
                          setActiveMenu(r.target);
                          setShowSearchResults(false);
                          setSearchQuery('');
                        }}
                        className="w-full text-left px-4 py-3 hover:bg-surface-muted border-b border-border last:border-none flex items-center gap-3"
                      >
                        <div className="p-2 bg-surface-muted rounded-lg">
                          <r.icon size={16} className="text-muted-foreground" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm truncate">{r.title}</p>
                          <p className="text-xs text-muted-foreground truncate">
                            {r.type} • {r.subtitle}
                          </p>
                        </div>
                      </button>
                    ))
                  ) : (
                    <div className="p-6 text-center text-sm text-muted-foreground">Nenhum resultado encontrado</div>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeControls />

            {/* Notificações */}
            <div className="relative">
              <button
                onClick={() => setShowNotifications((s) => !s)}
                className="size-9 grid place-items-center rounded-full bg-surface-muted text-muted-foreground hover:text-foreground relative transition-colors"
                aria-label="Notificações"
              >
                <Bell className="size-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 size-4 bg-accent text-accent-foreground text-[9px] font-bold rounded-full grid place-items-center">
                    {unreadCount}
                  </span>
                )}
              </button>
              {showNotifications && (
                <>
                  <button aria-label="Fechar" onClick={() => setShowNotifications(false)} className="fixed inset-0 z-30" />
                  <div className="absolute right-0 top-full mt-2 bg-popover rounded-xl shadow-xl border border-border overflow-hidden z-40 w-80">
                    <div className="p-4 border-b border-border flex items-center justify-between">
                      <h3 className="font-semibold">Notificações</h3>
                      {notifications.length > 0 && (
                        <button
                          onClick={() => setReadIds(new Set(notifications.map((n) => n.id)))}
                          className="text-xs font-semibold text-accent hover:underline"
                        >
                          Marcar lidas
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <div className="p-8 text-center text-sm text-muted-foreground">Nenhuma notificação</div>
                      ) : (
                        notifications.map((n) => {
                          const isRead = readIds.has(n.id);
                          return (
                            <button
                              key={n.id}
                              onClick={() => {
                                setReadIds((prev) => new Set(prev).add(n.id));
                                setActiveMenu('historico');
                                setShowNotifications(false);
                              }}
                              className={cn(
                                'w-full text-left p-4 hover:bg-surface-muted border-b border-border last:border-none flex items-start gap-3',
                                !isRead && 'bg-accent/5'
                              )}
                            >
                              <span className={cn('size-2 rounded-full mt-1.5 shrink-0', !isRead ? 'bg-accent' : 'bg-transparent')} />
                              <div className="flex-1 min-w-0">
                                <p className="font-semibold text-sm truncate">{n.title}</p>
                                <p className="text-xs text-muted-foreground mt-0.5 truncate">{n.message}</p>
                                <p className="text-[11px] text-muted-foreground/70 mt-1">{formatTime(n.time)}</p>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              onClick={() => setActiveMenu('novo')}
              className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-semibold shadow-sm hover:bg-primary/90 transition-all"
            >
              <Plus className="size-4" />
              <span className="hidden sm:inline">Novo Orçamento</span>
            </button>

            {/* Perfil */}
            <div className="relative">
              <button
                onClick={() => setShowProfile((s) => !s)}
                className="size-9 rounded-full bg-accent/15 text-accent grid place-items-center font-semibold text-sm hover:bg-accent/25 transition-colors"
                aria-label="Perfil"
              >
                {initials}
              </button>
              {showProfile && (
                <>
                  <button aria-label="Fechar" onClick={() => setShowProfile(false)} className="fixed inset-0 z-30" />
                  <div className="absolute right-0 top-full mt-2 bg-popover rounded-xl shadow-xl border border-border overflow-hidden z-40 w-60">
                    <div className="p-4 border-b border-border">
                      <p className="font-semibold text-sm truncate">{user?.name || 'Marmoraria'}</p>
                      <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
                    </div>
                    <button
                      onClick={() => {
                        setShowProfile(false);
                        setActiveMenu('configuracoes');
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-surface-muted flex items-center gap-3 text-sm"
                    >
                      <SettingsIcon size={16} className="text-muted-foreground" /> Configurações
                    </button>
                    <button
                      onClick={signOut}
                      className="w-full text-left px-4 py-3 hover:bg-destructive/10 flex items-center gap-3 text-sm text-destructive"
                    >
                      <LogOut size={16} /> Sair do Sistema
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Conteúdo */}
        <main className="flex-1 overflow-y-auto">
          <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeMenu}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              >
                {content[activeMenu] || (
                  <div className="flex items-center justify-center py-24 text-muted-foreground">
                    Seção "{activeLabel}" indisponível.
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>
    </div>
  );
}
