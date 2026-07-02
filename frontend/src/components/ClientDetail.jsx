import React, { useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { toast } from 'react-hot-toast';
import { Users, Search, Mail, Phone, MapPin, ChevronDown } from 'lucide-react';
import Spinner from './ui/Spinner';
import EmptyState from './ui/EmptyState';
import StatusBadge from './ui/StatusBadge';
import { cn } from '../utils/cn';

const brl = (v) => `R$ ${Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

export default function Clients() {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/marmoraria/clients');
        setClients(res.data.data || []);
      } catch (error) {
        toast.error('Erro ao carregar clientes');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = useMemo(
    () => clients.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()) || (c.email || '').toLowerCase().includes(search.toLowerCase())),
    [clients, search]
  );

  const totalRevenue = clients.reduce((s, c) => s + Number(c.total || 0), 0);

  return (
    <div className="space-y-6 animate-view">
      <div className="flex flex-wrap gap-4 justify-between items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Clientes</h1>
          <p className="text-muted-foreground text-sm mt-1">Carteira de clientes consolidada a partir dos seus orçamentos</p>
        </div>
        <div className="flex gap-3">
          <div className="rounded-xl border border-border bg-surface px-4 py-2 text-center">
            <p className="text-lg font-bold">{clients.length}</p>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Clientes</p>
          </div>
          <div className="rounded-xl border border-border bg-surface px-4 py-2 text-center">
            <p className="text-lg font-bold text-accent">{brl(totalRevenue)}</p>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Receita</p>
          </div>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
        <input
          type="text"
          placeholder="Buscar cliente…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 bg-surface border border-border rounded-lg focus:ring-2 focus:ring-accent/30 outline-none text-sm"
        />
      </div>

      {loading ? (
        <Spinner center label="Carregando clientes…" size={40} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Users} title="Nenhum cliente encontrado" description="Os clientes aparecem automaticamente conforme você gera orçamentos." />
      ) : (
        <div className="space-y-3">
          {filtered.map((c, i) => {
            const open = openId === i;
            return (
              <div key={i} className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden">
                <button onClick={() => setOpenId(open ? null : i)} className="w-full flex items-center gap-4 p-4 hover:bg-surface-muted transition-colors text-left">
                  <div className="size-11 rounded-full bg-accent/15 text-accent grid place-items-center font-semibold shrink-0">
                    {c.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate">{c.name}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {c.quotes_count} {c.quotes_count === 1 ? 'orçamento' : 'orçamentos'} · {c.email || 'sem e-mail'}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold text-accent">{brl(c.total)}</p>
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Total</p>
                  </div>
                  <ChevronDown size={18} className={cn('text-muted-foreground transition-transform', open && 'rotate-180')} />
                </button>
                {open && (
                  <div className="border-t border-border p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 bg-surface-muted/40">
                    <div className="space-y-2 text-sm">
                      <p className="flex items-center gap-2 text-muted-foreground"><Mail size={14} /> {c.email || '—'}</p>
                      <p className="flex items-center gap-2 text-muted-foreground"><Phone size={14} /> {c.phone || '—'}</p>
                      <p className="flex items-center gap-2 text-muted-foreground"><MapPin size={14} /> {c.address || '—'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2">Orçamentos por status</p>
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(c.statuses || {}).map(([st, n]) => (
                          <span key={st} className="inline-flex items-center gap-1.5">
                            <StatusBadge status={st} withDot={false} /> <span className="text-xs font-semibold text-muted-foreground">×{n}</span>
                          </span>
                        ))}
                      </div>
                      <p className="text-xs text-muted-foreground mt-3">Último orçamento: {c.last_quote_at ? new Date(c.last_quote_at).toLocaleDateString('pt-BR') : '—'}</p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
