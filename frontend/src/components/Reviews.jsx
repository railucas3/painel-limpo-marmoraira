import React, { useEffect, useState } from 'react';
import { Star, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import EmptyState from './ui/EmptyState';
import { cn } from '../utils/cn';

const STORAGE_KEY = 'zetto:reviews';

function Stars({ value, onChange, size = 18 }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type={onChange ? 'button' : undefined}
          onClick={onChange ? () => onChange(n) : undefined}
          className={cn(onChange && 'cursor-pointer', 'p-0.5')}
          aria-label={`${n} estrelas`}
        >
          <Star size={size} className={n <= value ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/40'} />
        </button>
      ))}
    </div>
  );
}

export default function Reviews() {
  const [reviews, setReviews] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ client: '', rating: 5, comment: '' });

  useEffect(() => {
    try {
      setReviews(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'));
    } catch {
      setReviews([]);
    }
  }, []);

  const persist = (next) => {
    setReviews(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const add = (e) => {
    e.preventDefault();
    if (!form.client.trim()) return toast.error('Informe o nome do cliente');
    const next = [{ id: Date.now(), ...form, date: new Date().toISOString() }, ...reviews];
    persist(next);
    setForm({ client: '', rating: 5, comment: '' });
    setShowForm(false);
    toast.success('Avaliação registrada');
  };

  const remove = (id) => persist(reviews.filter((r) => r.id !== id));

  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;

  return (
    <div className="space-y-6 animate-view">
      <div className="flex flex-wrap gap-4 justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Avaliações</h1>
          <p className="text-muted-foreground text-sm mt-1">Registre o feedback dos seus clientes (armazenamento local)</p>
        </div>
        <button onClick={() => setShowForm(true)} className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground font-semibold rounded-md hover:bg-primary/90 transition-all shadow-sm">
          <Plus size={18} /> Nova Avaliação
        </button>
      </div>

      {reviews.length > 0 && (
        <div className="flex items-center gap-4 bg-surface rounded-xl border border-border p-5 shadow-sm">
          <div className="text-center">
            <p className="text-4xl font-bold">{avg.toFixed(1)}</p>
            <Stars value={Math.round(avg)} />
          </div>
          <div className="text-sm text-muted-foreground">
            Baseado em <span className="font-semibold text-foreground">{reviews.length}</span> {reviews.length === 1 ? 'avaliação' : 'avaliações'}.
          </div>
        </div>
      )}

      {reviews.length === 0 ? (
        <EmptyState
          icon={Star}
          title="Sem avaliações ainda"
          description="Registre o feedback recebido dos clientes para acompanhar a satisfação."
          action={<button onClick={() => setShowForm(true)} className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground font-semibold rounded-md hover:bg-primary/90 transition-all"><Plus size={18} /> Nova Avaliação</button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reviews.map((r) => (
            <div key={r.id} className="bg-surface rounded-xl border border-border p-5 shadow-sm group">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{r.client}</p>
                  <Stars value={r.rating} size={15} />
                </div>
                <button onClick={() => remove(r.id)} className="p-1.5 rounded-md text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-all" title="Remover">
                  <Trash2 size={15} />
                </button>
              </div>
              {r.comment && <p className="text-sm text-muted-foreground mt-3">"{r.comment}"</p>}
              <p className="text-[11px] text-muted-foreground/70 mt-3">{new Date(r.date).toLocaleDateString('pt-BR')}</p>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 backdrop-blur-sm p-4" onClick={() => setShowForm(false)}>
          <div className="w-full max-w-md rounded-2xl bg-card border border-border p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold">Nova Avaliação</h3>
              <button onClick={() => setShowForm(false)} className="text-muted-foreground hover:text-foreground"><X size={20} /></button>
            </div>
            <form onSubmit={add} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">Cliente</label>
                <input value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })} className="w-full px-4 py-2.5 bg-surface-muted border border-border rounded-lg outline-none focus:ring-2 focus:ring-accent/30 text-sm" placeholder="Nome do cliente" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">Nota</label>
                <Stars value={form.rating} onChange={(n) => setForm({ ...form, rating: n })} size={26} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">Comentário</label>
                <textarea value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} rows={3} className="w-full px-4 py-2.5 bg-surface-muted border border-border rounded-lg outline-none focus:ring-2 focus:ring-accent/30 text-sm" placeholder="O que o cliente achou?" />
              </div>
              <button type="submit" className="w-full py-3 bg-primary text-primary-foreground font-semibold rounded-md hover:bg-primary/90 transition-all">Salvar Avaliação</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
