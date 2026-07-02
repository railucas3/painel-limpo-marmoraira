import React, { useState, useEffect, useMemo } from 'react';
import api from '../services/api';
import { toast } from 'react-hot-toast';
import { History, Eye, Copy, Trash2, Search, Plus, ChevronDown, Loader2 } from 'lucide-react';
import QuoteFinalPreview from './QuoteFinalPreview';
import Spinner from './ui/Spinner';
import EmptyState from './ui/EmptyState';
import StatusBadge, { QUOTE_STATUS, QUOTE_STATUS_LIST } from './ui/StatusBadge';
import { cn } from '../utils/cn';

const brl = (v) => `R$ ${parseFloat(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

function StatusMenu({ quote, onChange }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative inline-block">
      <button onClick={() => setOpen((o) => !o)} className="inline-flex items-center gap-1 group" title="Alterar status">
        <StatusBadge status={quote.status} />
        <ChevronDown size={13} className="text-muted-foreground group-hover:text-foreground" />
      </button>
      {open && (
        <>
          <button aria-label="Fechar" onClick={() => setOpen(false)} className="fixed inset-0 z-30" />
          <div className="absolute left-0 top-full mt-1 w-44 bg-popover border border-border rounded-lg shadow-lg p-1 z-40">
            {QUOTE_STATUS_LIST.map((st) => (
              <button
                key={st}
                onClick={() => {
                  setOpen(false);
                  if (st !== quote.status) onChange(quote, st);
                }}
                className={cn(
                  'w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-sm hover:bg-surface-muted transition-colors',
                  st === quote.status && 'bg-surface-muted'
                )}
              >
                <span className={cn('size-2 rounded-full', QUOTE_STATUS[st].dot)} />
                {QUOTE_STATUS[st].label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default function QuoteHistory({ onNew }) {
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(null);
  const [busy, setBusy] = useState(null);
  const [stones, setStones] = useState([]);
  const [services, setServices] = useState([]);
  const [preview, setPreview] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('TODOS');

  useEffect(() => {
    loadQuotes();
  }, []);

  async function loadQuotes() {
    try {
      const response = await api.get('/marmoraria/quotes');
      setQuotes(response.data.data || []);
    } catch (error) {
      toast.error('Erro ao carregar histórico de orçamentos');
    } finally {
      setLoading(false);
    }
  }

  async function changeStatus(quote, status) {
    setQuotes((prev) => prev.map((q) => (q.id === quote.id ? { ...q, status } : q))); // otimista
    try {
      await api.patch(`/marmoraria/quotes/${quote.id}/status`, { status });
      toast.success(`Status alterado para ${QUOTE_STATUS[status]?.label || status}`);
    } catch (error) {
      toast.error('Erro ao alterar status');
      loadQuotes();
    }
  }

  async function handleDelete(quote) {
    if (!window.confirm(`Excluir o orçamento de "${quote.client}"? Esta ação não pode ser desfeita.`)) return;
    setBusy(quote.id);
    try {
      await api.delete(`/marmoraria/quotes/${quote.id}`);
      toast.success('Orçamento excluído');
      setQuotes((prev) => prev.filter((q) => q.id !== quote.id));
    } catch (error) {
      toast.error('Erro ao excluir orçamento');
    } finally {
      setBusy(null);
    }
  }

  async function handleDuplicate(quote) {
    setBusy(quote.id);
    try {
      const { data } = await api.get(`/marmoraria/quotes/${quote.id}`);
      const q = data.data;
      const items = (q.items && q.items.length)
        ? q.items
        : q.stone_id
          ? [{ id: 1, stone_id: q.stone_id, largura: q.largura, altura: q.altura, technicalServices: {}, canvasElements: [] }]
          : [];
      await api.post('/marmoraria/quotes', {
        client: `${q.client} (cópia)`,
        client_email: q.client_email,
        client_phone: q.client_phone,
        client_address: q.client_address,
        payment_term: q.payment_term,
        discount: Number(q.discount || 0),
        service_ids: q.service_ids || [],
        layoutPieces: q.layoutPieces || [],
        layoutConfirmed: !!q.layoutConfirmed,
        items,
      });
      toast.success('Orçamento duplicado');
      loadQuotes();
    } catch (error) {
      toast.error('Erro ao duplicar orçamento');
    } finally {
      setBusy(null);
    }
  }

  async function openQuote(id) {
    setOpening(id);
    try {
      const [quoteRes, stonesRes, servicesRes] = await Promise.all([
        api.get(`/marmoraria/quotes/${id}`),
        stones.length ? Promise.resolve({ data: { data: stones } }) : api.get('/marmoraria/stones'),
        services.length ? Promise.resolve({ data: { data: services } }) : api.get('/marmoraria/services'),
      ]);

      const quote = quoteRes.data.data;
      const stoneList = stonesRes.data.data || [];
      const serviceList = servicesRes.data.data || [];
      setStones(stoneList);
      setServices(serviceList);

      const selectedExtraServices = serviceList.filter((service) => (quote.service_ids || []).includes(service.id));
      const additionalServicesTotal = selectedExtraServices.reduce((sum, service) => sum + Number(service.price || 0), 0);
      const servicesTotal = Number(quote.services_total || 0);

      setPreview({
        clientData: { name: quote.client, email: quote.client_email, phone: quote.client_phone, address: quote.client_address },
        quoteItems: quote.items || [],
        layoutPieces: quote.layoutPieces || [],
        stones: stoneList,
        selectedExtraServices,
        formData: { payment_term: quote.payment_term || 'À vista', discount: Number(quote.discount || 0), service_ids: quote.service_ids || [] },
        totals: {
          totalArea: Number(quote.area_total || 0),
          totalStone: Number(quote.stone_total || 0),
          totalTechnicalServices: Math.max(0, servicesTotal - additionalServicesTotal),
          additionalServicesTotal,
          subtotal: Number(quote.subtotal || 0),
          total: Number(quote.total || 0),
        },
      });
    } catch (error) {
      toast.error('Erro ao abrir o orçamento');
    } finally {
      setOpening(null);
    }
  }

  const filtered = useMemo(() => {
    return quotes.filter((q) => {
      const matchesSearch = (q.client || '').toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'TODOS' || q.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [quotes, search, statusFilter]);

  return (
    <div className="space-y-6 animate-view">
      <div className="flex flex-wrap gap-4 justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Histórico de Orçamentos</h1>
          <p className="text-muted-foreground text-sm mt-1">Visualize, atualize o status e gerencie seus orçamentos</p>
        </div>
        <button
          onClick={() => onNew?.()}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground font-semibold rounded-md hover:bg-primary/90 transition-all shadow-sm"
        >
          <Plus size={18} /> Novo Orçamento
        </button>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
          <input
            type="text"
            placeholder="Buscar por cliente…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-surface border border-border rounded-lg focus:ring-2 focus:ring-accent/30 outline-none text-sm"
          />
        </div>
        <div className="flex bg-surface rounded-lg p-1 border border-border overflow-x-auto">
          {['TODOS', ...QUOTE_STATUS_LIST].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={cn(
                'px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap',
                statusFilter === st ? 'text-accent bg-surface-muted' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {st === 'TODOS' ? 'Todos' : QUOTE_STATUS[st].label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <Spinner center label="Carregando histórico…" size={40} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={History}
          title={quotes.length === 0 ? 'Nenhum orçamento ainda' : 'Nenhum resultado'}
          description={quotes.length === 0 ? 'Crie seu primeiro orçamento para começar a registrar vendas.' : 'Ajuste a busca ou o filtro de status.'}
          action={
            quotes.length === 0 && (
              <button onClick={() => onNew?.()} className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground font-semibold rounded-md hover:bg-primary/90 transition-all">
                <Plus size={18} /> Novo Orçamento
              </button>
            )
          }
        />
      ) : (
        <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-muted-foreground text-[10px] font-semibold uppercase tracking-widest border-b border-border">
                  <th className="px-6 py-3">ID</th>
                  <th className="px-6 py-3">Cliente</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Total</th>
                  <th className="px-6 py-3">Data</th>
                  <th className="px-6 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((quote) => (
                  <tr key={quote.id} className="border-b border-border last:border-none hover:bg-surface-muted transition-colors">
                    <td className="px-6 py-4 font-mono text-xs text-muted-foreground">#{String(quote.id).slice(0, 8)}</td>
                    <td className="px-6 py-4 font-semibold">{quote.client || 'Cliente'}</td>
                    <td className="px-6 py-4"><StatusMenu quote={quote} onChange={changeStatus} /></td>
                    <td className="px-6 py-4 font-semibold">{brl(quote.total)}</td>
                    <td className="px-6 py-4 text-sm text-muted-foreground">
                      {new Date(quote.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => openQuote(quote.id)} disabled={opening === quote.id} className="p-2 text-muted-foreground hover:text-accent rounded-md hover:bg-surface transition-colors disabled:opacity-40" title="Visualizar">
                          {opening === quote.id ? <Loader2 size={17} className="animate-spin" /> : <Eye size={17} />}
                        </button>
                        <button onClick={() => handleDuplicate(quote)} disabled={busy === quote.id} className="p-2 text-muted-foreground hover:text-foreground rounded-md hover:bg-surface transition-colors disabled:opacity-40" title="Duplicar">
                          <Copy size={17} />
                        </button>
                        <button onClick={() => handleDelete(quote)} disabled={busy === quote.id} className="p-2 text-muted-foreground hover:text-destructive rounded-md hover:bg-surface transition-colors disabled:opacity-40" title="Excluir">
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <QuoteFinalPreview
        open={!!preview}
        onClose={() => setPreview(null)}
        clientData={preview?.clientData || {}}
        quoteItems={preview?.quoteItems || []}
        layoutPieces={preview?.layoutPieces || []}
        totals={preview?.totals || { totalArea: 0, totalStone: 0, totalTechnicalServices: 0, additionalServicesTotal: 0, subtotal: 0, total: 0 }}
        formData={preview?.formData || { payment_term: '', discount: 0 }}
        selectedExtraServices={preview?.selectedExtraServices || []}
        stones={preview?.stones || stones}
      />
    </div>
  );
}
