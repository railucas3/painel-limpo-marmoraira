import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { toast } from 'react-hot-toast';
import { BarChart3, FileText, TrendingUp, Gem } from 'lucide-react';
import Spinner from './ui/Spinner';
import EmptyState from './ui/EmptyState';

export default function Reports() {
  const [quotes, setQuotes] = useState([]);
  const [stones, setStones] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const [quotesRes, stonesRes] = await Promise.all([
        api.get('/marmoraria/quotes'),
        api.get('/marmoraria/stones'),
      ]);
      setQuotes(quotesRes.data.data || []);
      setStones(stonesRes.data.data || []);
    } catch (error) {
      toast.error('Erro ao carregar relatórios');
    } finally {
      setLoading(false);
    }
  }

  const totalRevenue = quotes.reduce((sum, q) => sum + (parseFloat(q.total) || 0), 0);
  const avgQuote = quotes.length > 0 ? totalRevenue / quotes.length : 0;

  const stoneSales = stones
    .reduce((acc, stone) => {
      const stoneQuotes = quotes.filter((q) => q.stone_id === stone.id);
      const count = stoneQuotes.length;
      const total = stoneQuotes.reduce((sum, q) => sum + (parseFloat(q.total) || 0), 0);
      if (count > 0) acc.push({ name: stone.name, count, total });
      return acc;
    }, [])
    .sort((a, b) => b.total - a.total);

  const brl = (v) => `R$ ${Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
  const cards = [
    { label: 'Receita Total', value: brl(totalRevenue), icon: TrendingUp },
    { label: 'Ticket Médio', value: brl(avgQuote), icon: FileText },
    { label: 'Total de Orçamentos', value: quotes.length, icon: BarChart3 },
  ];

  return (
    <div className="space-y-6 animate-view">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Relatórios</h1>
        <p className="text-muted-foreground text-sm mt-1">Análise de desempenho e métricas do seu negócio</p>
      </div>

      {loading ? (
        <Spinner center label="Carregando relatórios…" size={40} />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {cards.map((c) => (
              <div key={c.label} className="bg-card p-6 rounded-xl border border-border shadow-sm">
                <div className="size-10 rounded-lg bg-accent/10 text-accent grid place-items-center mb-4">
                  <c.icon size={20} />
                </div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-1">{c.label}</p>
                <p className="text-3xl font-bold tracking-tight">{c.value}</p>
              </div>
            ))}
          </div>

          <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
            <div className="p-6 border-b border-border">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <Gem size={20} className="text-accent" /> Pedras Mais Vendidas
              </h3>
            </div>
            <div className="p-6">
              {stoneSales.length === 0 ? (
                <EmptyState icon={Gem} title="Sem dados de vendas ainda" description="Os relatórios aparecem conforme você gera orçamentos." />
              ) : (
                <div className="space-y-3">
                  {stoneSales.map((stone, index) => (
                    <div key={index} className="flex items-center justify-between p-4 bg-surface-muted rounded-xl">
                      <div>
                        <p className="font-semibold">{stone.name}</p>
                        <p className="text-xs font-medium text-muted-foreground">
                          {stone.count} {stone.count === 1 ? 'orçamento' : 'orçamentos'}
                        </p>
                      </div>
                      <p className="text-xl font-bold text-accent">{brl(stone.total)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
