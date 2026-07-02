import React, { useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { toast } from 'react-hot-toast';
import { PieChart, TrendingUp, Calendar as CalIcon } from 'lucide-react';
import Spinner from './ui/Spinner';
import EmptyState from './ui/EmptyState';
import { QUOTE_STATUS } from './ui/StatusBadge';

const brl = (v) => `R$ ${Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

export default function RevenueDetail() {
  const [quotes, setQuotes] = useState([]);
  const [stones, setStones] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [q, s] = await Promise.all([api.get('/marmoraria/quotes'), api.get('/marmoraria/stones')]);
        setQuotes(q.data.data || []);
        setStones(s.data.data || []);
      } catch (error) {
        toast.error('Erro ao carregar o detalhamento');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const model = useMemo(() => {
    const total = quotes.reduce((sum, q) => sum + (parseFloat(q.total) || 0), 0);

    const byStatus = {};
    quotes.forEach((q) => {
      const st = q.status || 'PENDENTE';
      if (!byStatus[st]) byStatus[st] = { count: 0, total: 0 };
      byStatus[st].count += 1;
      byStatus[st].total += parseFloat(q.total) || 0;
    });

    const stoneName = (id) => stones.find((s) => s.id === id)?.name || 'Sem pedra';
    const byStone = {};
    quotes.forEach((q) => {
      const name = stoneName(q.stone_id);
      byStone[name] = (byStone[name] || 0) + (parseFloat(q.total) || 0);
    });
    const topStones = Object.entries(byStone).map(([name, v]) => ({ name, total: v })).sort((a, b) => b.total - a.total).slice(0, 6);

    // Últimos 6 meses
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const label = d.toLocaleDateString('pt-BR', { month: 'short' });
      const sum = quotes
        .filter((q) => {
          const qd = new Date(q.created_at);
          return qd.getFullYear() === d.getFullYear() && qd.getMonth() === d.getMonth();
        })
        .reduce((s, q) => s + (parseFloat(q.total) || 0), 0);
      months.push({ key, label, total: sum });
    }
    const maxMonth = Math.max(1, ...months.map((m) => m.total));
    const maxStone = Math.max(1, ...topStones.map((s) => s.total));

    return { total, byStatus, topStones, months, maxMonth, maxStone };
  }, [quotes, stones]);

  if (loading) return <Spinner center label="Carregando detalhamento…" size={40} />;

  return (
    <div className="space-y-6 animate-view">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Detalhe de Receita</h1>
        <p className="text-muted-foreground text-sm mt-1">Quebra da receita por status, material e período</p>
      </div>

      {quotes.length === 0 ? (
        <EmptyState icon={PieChart} title="Sem dados ainda" description="Gere orçamentos para visualizar o detalhamento de receita." />
      ) : (
        <>
          <div className="bg-foreground text-background rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-accent">Receita acumulada</p>
              <p className="text-4xl font-bold tracking-tight mt-1">{brl(model.total)}</p>
            </div>
            <TrendingUp size={40} className="text-background/40" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Por status */}
            <div className="bg-surface rounded-xl border border-border shadow-sm p-6">
              <h3 className="font-bold mb-4 flex items-center gap-2"><PieChart size={18} className="text-accent" /> Por status</h3>
              <div className="space-y-3">
                {Object.entries(model.byStatus).map(([st, data]) => (
                  <div key={st} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <span className={`size-2 rounded-full ${QUOTE_STATUS[st]?.dot || 'bg-muted'}`} />
                      {QUOTE_STATUS[st]?.label || st}
                      <span className="text-muted-foreground">({data.count})</span>
                    </span>
                    <span className="font-semibold">{brl(data.total)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Por mês */}
            <div className="bg-surface rounded-xl border border-border shadow-sm p-6">
              <h3 className="font-bold mb-4 flex items-center gap-2"><CalIcon size={18} className="text-accent" /> Últimos 6 meses</h3>
              <div className="flex items-end justify-between gap-2 h-40">
                {model.months.map((m) => (
                  <div key={m.key} className="flex-1 flex flex-col items-center gap-2">
                    <div className="w-full flex-1 flex items-end">
                      <div className="w-full rounded-t-md bg-accent/80" style={{ height: `${(m.total / model.maxMonth) * 100}%`, minHeight: m.total > 0 ? 4 : 0 }} title={brl(m.total)} />
                    </div>
                    <span className="text-[10px] text-muted-foreground capitalize">{m.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Por pedra */}
          <div className="bg-surface rounded-xl border border-border shadow-sm p-6">
            <h3 className="font-bold mb-4">Receita por material</h3>
            <div className="space-y-4">
              {model.topStones.map((s) => (
                <div key={s.name}>
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="font-medium text-foreground/80">{s.name}</span>
                    <span className="font-bold">{brl(s.total)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-surface-muted overflow-hidden">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${(s.total / model.maxStone) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
