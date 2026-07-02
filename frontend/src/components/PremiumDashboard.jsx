import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from 'recharts';
import {
  TrendingUp, Gem, FileText, ArrowUpRight, ArrowDownRight, Sparkles, Plus,
} from 'lucide-react';
import api from '../services/api';
import { toast } from 'react-hot-toast';
import Spinner from './ui/Spinner';
import StatusBadge from './ui/StatusBadge';
import { cn } from '../utils/cn';

const RANGES = [
  { id: 7, label: '7 DIAS' },
  { id: 30, label: '30 DIAS' },
  { id: 90, label: '90 DIAS' },
];

// Cores de status reativas ao tema (resolvem var() no elemento SVG).
const STATUS_META = {
  PENDENTE: { label: 'Pendente', color: 'oklch(0.78 0.15 80)' },
  APROVADO: { label: 'Aprovado', color: 'oklch(var(--success))' },
  NEGOCIANDO: { label: 'Negociando', color: 'oklch(var(--accent))' },
  FINALIZADO: { label: 'Finalizado', color: 'oklch(var(--foreground) / 0.55)' },
  CANCELADO: { label: 'Cancelado', color: 'oklch(var(--destructive))' },
};

const brl = (v) => `R$ ${Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
const brlShort = (v) => {
  const n = Number(v || 0);
  if (n >= 1000) return `R$ ${(n / 1000).toFixed(1)}k`;
  return `R$ ${n.toFixed(0)}`;
};

const containerVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.06 } } };
const itemVariants = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 240, damping: 22 } } };

function Sparkline({ data, id }) {
  return (
    <ResponsiveContainer width="100%" height={40}>
      <AreaChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="oklch(var(--accent))" stopOpacity={0.4} />
            <stop offset="100%" stopColor="oklch(var(--accent))" stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area type="monotone" dataKey="v" stroke="oklch(var(--accent))" strokeWidth={2} fill={`url(#${id})`} dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

function TrendChip({ value }) {
  const up = value >= 0;
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-bold', up ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive')}>
      {up ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
      {Math.abs(value).toFixed(0)}%
    </span>
  );
}

export default function PremiumDashboard({ onNavigate }) {
  const [loading, setLoading] = useState(true);
  const [quotes, setQuotes] = useState([]);
  const [stones, setStones] = useState([]);
  const [services, setServices] = useState([]);
  const [range, setRange] = useState(30);

  useEffect(() => { loadDashboardData(); }, []);

  async function loadDashboardData() {
    try {
      const [quotesRes, stonesRes, servicesRes] = await Promise.all([
        api.get('/marmoraria/quotes'),
        api.get('/marmoraria/stones'),
        api.get('/marmoraria/services'),
      ]);
      setQuotes(quotesRes.data.data || []);
      setStones(stonesRes.data.data || []);
      setServices(servicesRes.data.data || []);
    } catch (error) {
      toast.error('Erro ao carregar dados do dashboard');
    } finally {
      setLoading(false);
    }
  }

  const model = useMemo(() => {
    const now = Date.now();
    const dayMs = 86400000;
    const startCur = now - range * dayMs;
    const startPrev = now - 2 * range * dayMs;
    const inRange = (d, a, b) => { const t = new Date(d).getTime(); return t >= a && t < b; };

    const curQuotes = quotes.filter((q) => inRange(q.created_at, startCur, now));
    const prevQuotes = quotes.filter((q) => inRange(q.created_at, startPrev, startCur));
    const sum = (arr) => arr.reduce((s, q) => s + (parseFloat(q.total) || 0), 0);
    const curRevenue = sum(curQuotes);
    const prevRevenue = sum(prevQuotes);
    const pct = (cur, prev) => (prev > 0 ? ((cur - prev) / prev) * 100 : cur > 0 ? 100 : 0);

    const buckets = Math.min(range, 12);
    const bucketMs = (range * dayMs) / buckets;
    const series = Array.from({ length: buckets }, (_, i) => {
      const from = startCur + i * bucketMs;
      const to = from + bucketMs;
      const qs = quotes.filter((q) => inRange(q.created_at, from, to));
      const label = new Date(from).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
      return { label, receita: sum(qs), orcamentos: qs.length };
    });
    const spark = (key) => series.map((s) => ({ v: s[key] }));

    const statusCounts = {};
    quotes.forEach((q) => { const s = q.status || 'PENDENTE'; statusCounts[s] = (statusCounts[s] || 0) + 1; });
    const statusData = Object.entries(statusCounts).map(([k, v]) => ({
      key: k, name: STATUS_META[k]?.label || k, value: v, color: STATUS_META[k]?.color || 'oklch(var(--muted-foreground))',
    }));

    const typeCounts = {};
    stones.forEach((s) => { const t = s.type || 'Outro'; typeCounts[t] = (typeCounts[t] || 0) + 1; });
    const topMaterials = Object.entries(typeCounts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
    const maxMaterial = Math.max(1, ...topMaterials.map((m) => m.value));
    const ticket = curQuotes.length ? curRevenue / curQuotes.length : 0;

    return {
      curRevenue, series, statusData, topMaterials, maxMaterial, ticket,
      revenueTrend: pct(curRevenue, prevRevenue),
      quotesTrend: pct(curQuotes.length, prevQuotes.length),
      curQuotesCount: curQuotes.length,
      sparkReceita: spark('receita'),
      sparkOrcamentos: spark('orcamentos'),
      recent: [...quotes].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 6),
    };
  }, [quotes, stones, services, range]);

  const kpis = [
    { label: 'Receita Total', value: brl(model.curRevenue), icon: TrendingUp, spark: model.sparkReceita, sid: 'sp1', trend: model.revenueTrend, hint: 'vs. período anterior' },
    { label: 'Orçamentos', value: model.curQuotesCount, icon: FileText, spark: model.sparkOrcamentos, sid: 'sp2', trend: model.quotesTrend, hint: `${model.recent.length} recentes` },
    { label: 'Ticket Médio', value: brl(model.ticket), icon: Sparkles, spark: model.sparkReceita, sid: 'sp3', hint: 'média por orçamento' },
    { label: 'Catálogo', value: `${stones.length} pedras`, icon: Gem, spark: model.sparkOrcamentos, sid: 'sp4', hint: `${services.length} serviços cadastrados` },
  ];

  if (loading) return <Spinner center label="Carregando dashboard…" size={40} />;

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="show" className="space-y-8">
      {/* Cabeçalho */}
      <motion.div variants={itemVariants} className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Visão Geral</h1>
          <p className="mt-1 text-muted-foreground">Centro de comando da sua marmoraria.</p>
        </div>
        <div className="flex bg-surface rounded-lg p-1 border border-border">
          {RANGES.map((r) => (
            <button
              key={r.id}
              onClick={() => setRange(r.id)}
              className={cn(
                'px-4 py-1.5 text-xs font-semibold rounded-md transition-colors',
                range === r.id ? 'text-accent bg-surface-muted' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
      </motion.div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <motion.div key={kpi.label} variants={itemVariants} className="kpi-card bg-surface p-6 rounded-xl border border-border shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <div className="size-9 rounded-lg bg-accent/10 text-accent grid place-items-center">
                <kpi.icon className="size-4" />
              </div>
              {typeof kpi.trend === 'number' && <TrendChip value={kpi.trend} />}
            </div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-2">{kpi.label}</p>
            <h3 className="text-2xl font-bold tracking-tight">{kpi.value}</h3>
            <p className="text-xs text-muted-foreground mt-2">{kpi.hint}</p>
            <div className="kpi-progress mt-3 -mx-1"><Sparkline data={kpi.spark} id={kpi.sid} /></div>
          </motion.div>
        ))}
      </div>

      {/* Gráfico principal + status */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <motion.div variants={itemVariants} className="bg-surface rounded-xl border border-border shadow-sm lg:col-span-2 overflow-hidden">
          <div className="p-6 border-b border-border flex items-center justify-between">
            <div>
              <h2 className="font-bold">Performance de Vendas</h2>
              <p className="text-xs text-muted-foreground mt-1">Receita e volume nos últimos {range} dias</p>
            </div>
            <div className="flex gap-4 text-xs">
              <span className="flex items-center gap-2 text-muted-foreground"><span className="size-2 rounded-full bg-accent" /> Receita</span>
              <span className="flex items-center gap-2 text-muted-foreground"><span className="size-2 rounded-full bg-foreground/40" /> Orçamentos</span>
            </div>
          </div>
          <div className="p-6 h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={model.series} margin={{ top: 6, right: 8, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="gRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(var(--accent))" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="oklch(var(--accent))" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gOrc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(var(--foreground))" stopOpacity={0.18} />
                    <stop offset="100%" stopColor="oklch(var(--foreground))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="oklch(var(--border))" />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'oklch(var(--muted-foreground))', fontSize: 11, fontWeight: 600 }} dy={8} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: 'oklch(var(--muted-foreground))', fontSize: 11, fontWeight: 600 }} tickFormatter={brlShort} width={56} />
                <Tooltip
                  contentStyle={{ background: 'oklch(var(--popover))', border: '1px solid oklch(var(--border))', borderRadius: 12, color: 'oklch(var(--popover-foreground))' }}
                  labelStyle={{ color: 'oklch(var(--muted-foreground))', fontWeight: 700 }}
                  formatter={(v, n) => (n === 'receita' ? [brl(v), 'Receita'] : [v, 'Orçamentos'])}
                />
                <Area type="monotone" dataKey="receita" stroke="oklch(var(--accent))" strokeWidth={3} fill="url(#gRev)" />
                <Area type="monotone" dataKey="orcamentos" stroke="oklch(var(--foreground) / 0.5)" strokeWidth={2.5} fill="url(#gOrc)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="bg-surface rounded-xl border border-border shadow-sm flex flex-col p-6">
          <h2 className="font-bold">Status dos Orçamentos</h2>
          <p className="text-xs text-muted-foreground mt-1">Distribuição por estado</p>
          <div className="relative mt-2 flex-1 min-h-[210px]">
            <ResponsiveContainer width="100%" height={210}>
              <PieChart>
                <Pie data={model.statusData} innerRadius={62} outerRadius={88} paddingAngle={4} dataKey="value" stroke="none">
                  {model.statusData.map((e, i) => <Cell key={i} fill={e.color} />)}
                </Pie>
                <Tooltip contentStyle={{ background: 'oklch(var(--popover))', border: '1px solid oklch(var(--border))', borderRadius: 12, color: 'oklch(var(--popover-foreground))' }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold">{quotes.length}</span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Total</span>
            </div>
          </div>
          <div className="mt-4 space-y-2">
            {model.statusData.length === 0 && <p className="text-center text-sm text-muted-foreground">Sem orçamentos ainda</p>}
            {model.statusData.map((s) => (
              <div key={s.name} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-muted-foreground"><span className="size-2 rounded-full" style={{ background: s.color }} /> {s.name}</span>
                <span className="font-bold tabular-nums">{s.value}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Recentes + Top materiais */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <motion.div variants={itemVariants} className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between p-6 border-b border-border">
            <h2 className="font-bold">Últimos Orçamentos</h2>
            <button onClick={() => onNavigate?.('historico')} className="text-xs font-semibold text-accent hover:underline">Ver histórico</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground border-b border-border">
                  <th className="px-6 py-3">Cliente</th>
                  <th className="px-6 py-3">Estado</th>
                  <th className="px-6 py-3">Valor</th>
                  <th className="px-6 py-3">Data</th>
                </tr>
              </thead>
              <tbody>
                {model.recent.map((q) => (
                  <tr key={q.id} className="border-b border-border last:border-none hover:bg-surface-muted transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="size-9 rounded-full bg-accent/15 text-accent grid place-items-center text-sm font-semibold">
                          {(q.client || 'C')[0].toUpperCase()}
                        </div>
                        <span className="font-semibold">{q.client || 'Cliente'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4"><StatusBadge status={q.status} /></td>
                    <td className="px-6 py-4 font-semibold">{brl(q.total)}</td>
                    <td className="px-6 py-4 text-sm text-muted-foreground">{new Date(q.created_at).toLocaleDateString('pt-BR')}</td>
                  </tr>
                ))}
                {model.recent.length === 0 && (
                  <tr><td colSpan="4" className="px-6 py-12 text-center text-muted-foreground">Nenhum orçamento encontrado</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="bg-surface rounded-xl border border-border shadow-sm p-6">
          <h2 className="font-bold mb-5">Top Materiais</h2>
          <div className="space-y-4">
            {model.topMaterials.length === 0 && <p className="text-sm text-muted-foreground">Catálogo vazio</p>}
            {model.topMaterials.map((m) => (
              <div key={m.name}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="font-medium text-foreground/80">{m.name}</span>
                  <span className="font-bold tabular-nums">{m.value}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                  <motion.div
                    className="h-full rounded-full bg-accent"
                    initial={{ width: 0 }}
                    animate={{ width: `${(m.value / model.maxMaterial) * 100}%` }}
                    transition={{ duration: 0.8, ease: 'easeOut' }}
                  />
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
