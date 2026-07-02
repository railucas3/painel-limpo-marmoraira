import React, { useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { toast } from 'react-hot-toast';
import { ChevronLeft, ChevronRight, FileText } from 'lucide-react';
import Spinner from './ui/Spinner';
import StatusBadge from './ui/StatusBadge';
import { cn } from '../utils/cn';

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const brl = (v) => `R$ ${Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export default function CalendarComponent() {
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cursor, setCursor] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/marmoraria/quotes');
        setQuotes(res.data.data || []);
      } catch (error) {
        toast.error('Erro ao carregar o calendário');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const byDay = useMemo(() => {
    const map = {};
    quotes.forEach((q) => {
      const d = new Date(q.created_at);
      const k = dayKey(d);
      (map[k] = map[k] || []).push(q);
    });
    return map;
  }, [quotes]);

  const cells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const arr = [];
    for (let i = 0; i < firstWeekday; i++) arr.push(null);
    for (let d = 1; d <= daysInMonth; d++) arr.push(new Date(year, month, d));
    return arr;
  }, [cursor]);

  const selectedQuotes = selected ? byDay[selected] || [] : [];
  const monthLabel = cursor.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const today = dayKey(new Date());

  if (loading) return <Spinner center label="Carregando calendário…" size={40} />;

  return (
    <div className="space-y-6 animate-view">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Calendário</h1>
        <p className="text-muted-foreground text-sm mt-1">Orçamentos por data de criação</p>
      </div>

      <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h2 className="font-bold capitalize">{monthLabel}</h2>
          <div className="flex items-center gap-1">
            <button onClick={() => { setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1)); setSelected(null); }} className="p-2 rounded-md text-muted-foreground hover:bg-surface-muted hover:text-foreground"><ChevronLeft size={18} /></button>
            <button onClick={() => { const d = new Date(); setCursor(new Date(d.getFullYear(), d.getMonth(), 1)); setSelected(null); }} className="px-3 py-1.5 text-xs font-semibold rounded-md text-muted-foreground hover:bg-surface-muted hover:text-foreground">Hoje</button>
            <button onClick={() => { setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)); setSelected(null); }} className="p-2 rounded-md text-muted-foreground hover:bg-surface-muted hover:text-foreground"><ChevronRight size={18} /></button>
          </div>
        </div>

        <div className="grid grid-cols-7 text-center text-[10px] font-semibold uppercase tracking-widest text-muted-foreground border-b border-border">
          {WEEKDAYS.map((w) => <div key={w} className="py-2">{w}</div>)}
        </div>

        <div className="grid grid-cols-7">
          {cells.map((d, i) => {
            if (!d) return <div key={i} className="aspect-square border-b border-r border-border/60 bg-surface-muted/30" />;
            const k = dayKey(d);
            const items = byDay[k] || [];
            const isToday = k === today;
            const isSelected = k === selected;
            return (
              <button
                key={i}
                onClick={() => setSelected(isSelected ? null : k)}
                className={cn(
                  'aspect-square border-b border-r border-border/60 p-1.5 text-left flex flex-col gap-1 transition-colors hover:bg-surface-muted',
                  isSelected && 'bg-accent/10',
                )}
              >
                <span className={cn('text-xs font-semibold size-6 grid place-items-center rounded-full', isToday && 'bg-accent text-accent-foreground')}>{d.getDate()}</span>
                {items.length > 0 && (
                  <span className="text-[10px] font-semibold text-accent">{items.length} orç.</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {selected && (
        <div className="bg-surface rounded-xl border border-border shadow-sm p-5">
          <h3 className="font-bold mb-3">
            {(() => {
              const [y, m, dd] = selected.split('-').map(Number);
              return new Date(y, m, dd).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
            })()}
          </h3>
          {selectedQuotes.length === 0 ? (
            <p className="text-sm text-muted-foreground flex items-center gap-2"><FileText size={15} /> Nenhum orçamento neste dia.</p>
          ) : (
            <div className="space-y-2">
              {selectedQuotes.map((q) => (
                <div key={q.id} className="flex items-center justify-between gap-3 p-3 rounded-lg bg-surface-muted">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{q.client || 'Cliente'}</p>
                    <p className="text-xs text-muted-foreground">{brl(q.total)}</p>
                  </div>
                  <StatusBadge status={q.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
