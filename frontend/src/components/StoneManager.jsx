import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { toast } from 'react-hot-toast';
import { Plus, Search, Trash2, Edit2, Gem, X } from 'lucide-react';
import Spinner from './ui/Spinner';
import EmptyState from './ui/EmptyState';

export default function StoneManager() {
  const [stones, setStones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const emptyForm = { name: '', type: 'Mármore', price: '', thickness: '2cm', color: '' };
  const [formData, setFormData] = useState(emptyForm);

  useEffect(() => {
    loadStones();
  }, []);

  async function loadStones() {
    try {
      const response = await api.get('/marmoraria/stones');
      setStones(response.data.data);
    } catch (error) {
      toast.error('Erro ao carregar pedras');
    } finally {
      setLoading(false);
    }
  }

  function openCreate() {
    setEditingId(null);
    setFormData(emptyForm);
    setIsModalOpen(true);
  }

  function openEdit(stone) {
    setEditingId(stone.id);
    setFormData({
      name: stone.name || '',
      type: stone.type || 'Mármore',
      price: stone.price ?? '',
      thickness: stone.thickness || '',
      color: stone.color || '',
    });
    setIsModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      if (editingId) {
        await api.put(`/marmoraria/stones/${editingId}`, formData);
        toast.success('Pedra atualizada com sucesso!');
      } else {
        await api.post('/marmoraria/stones', formData);
        toast.success('Pedra adicionada com sucesso!');
      }
      setIsModalOpen(false);
      setEditingId(null);
      setFormData(emptyForm);
      loadStones();
    } catch (error) {
      toast.error('Erro ao salvar pedra');
    }
  }

  async function handleDelete(stone) {
    if (!window.confirm(`Remover a pedra "${stone.name}" do catálogo?`)) return;
    try {
      await api.delete(`/marmoraria/stones/${stone.id}`);
      toast.success('Pedra removida com sucesso!');
      loadStones();
    } catch (error) {
      toast.error('Erro ao remover pedra');
    }
  }

  const filteredStones = stones.filter(
    (stone) =>
      (stone.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (stone.type || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-view">
      <div className="flex flex-wrap gap-4 justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Catálogo de Pedras</h1>
          <p className="text-muted-foreground text-sm mt-1">Gerencie seus mármores, granitos e pedras sintéticas</p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground font-semibold rounded-md hover:bg-primary/90 transition-all shadow-sm"
        >
          <Plus size={18} /> Nova Pedra
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
        <input
          type="text"
          placeholder="Buscar por nome ou tipo…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 bg-surface border border-border rounded-lg focus:ring-2 focus:ring-accent/30 outline-none text-sm"
        />
      </div>

      {loading ? (
        <Spinner center label="Carregando catálogo…" size={40} />
      ) : filteredStones.length === 0 ? (
        <EmptyState
          icon={Gem}
          title="Nenhuma pedra encontrada"
          description="Adicione novas pedras ao seu catálogo para começar a montar orçamentos."
          action={
            <button onClick={openCreate} className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground font-semibold rounded-md hover:bg-primary/90 transition-all">
              <Plus size={18} /> Nova Pedra
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredStones.map((stone) => (
            <div key={stone.id} className="bg-card rounded-xl border border-border shadow-sm overflow-hidden group hover:shadow-md transition-all">
              <div className="h-32 bg-surface-muted flex items-center justify-center border-b border-border relative">
                <div className="size-16 bg-surface rounded-xl shadow-sm grid place-items-center text-accent">
                  <Gem size={30} />
                </div>
                <div className="absolute top-3 right-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => openEdit(stone)} title="Editar pedra" className="p-2 bg-surface text-muted-foreground hover:text-accent rounded-lg shadow-sm">
                    <Edit2 size={15} />
                  </button>
                  <button onClick={() => handleDelete(stone)} title="Remover pedra" className="p-2 bg-surface text-muted-foreground hover:text-destructive rounded-lg shadow-sm">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
              <div className="p-6">
                <div className="flex justify-between items-start mb-2 gap-2">
                  <h3 className="font-semibold">{stone.name}</h3>
                  <span className="text-xs font-semibold text-accent bg-accent/10 px-2 py-1 rounded-md shrink-0">{stone.type}</span>
                </div>
                <p className="text-2xl font-bold tracking-tight">
                  R$ {parseFloat(stone.price || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">Preço por m²</p>
                <div className="mt-4 pt-4 border-t border-border flex justify-between text-xs font-medium text-muted-foreground">
                  <span>Espessura: {stone.thickness || '—'}</span>
                  <span>Cor: {stone.color || '—'}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal criar/editar */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 backdrop-blur-sm p-4">
          <div className="bg-card rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-border">
            <div className="p-6 border-b border-border flex justify-between items-center">
              <h3 className="text-lg font-semibold">{editingId ? 'Editar Pedra' : 'Cadastrar Nova Pedra'}</h3>
              <button onClick={() => { setIsModalOpen(false); setEditingId(null); }} className="text-muted-foreground hover:text-foreground">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <Field label="Nome da Pedra">
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className={inputCls}
                  placeholder="Ex: Granito Preto São Gabriel"
                />
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Tipo">
                  <select value={formData.type} onChange={(e) => setFormData({ ...formData, type: e.target.value })} className={inputCls}>
                    <option>Mármore</option>
                    <option>Granito</option>
                    <option>Quartzo</option>
                    <option>Sintética</option>
                  </select>
                </Field>
                <Field label="Preço (m²)">
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    className={inputCls}
                    placeholder="0,00"
                  />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Espessura">
                  <input type="text" value={formData.thickness} onChange={(e) => setFormData({ ...formData, thickness: e.target.value })} className={inputCls} placeholder="2cm" />
                </Field>
                <Field label="Cor Predominante">
                  <input type="text" value={formData.color} onChange={(e) => setFormData({ ...formData, color: e.target.value })} className={inputCls} placeholder="Preto" />
                </Field>
              </div>
              <button type="submit" className="w-full py-3 bg-primary text-primary-foreground font-semibold rounded-md hover:bg-primary/90 transition-all mt-2">
                {editingId ? 'Atualizar Pedra' : 'Salvar Pedra'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const inputCls = 'w-full px-4 py-2.5 bg-surface-muted border border-border rounded-lg outline-none focus:ring-2 focus:ring-accent/30 text-sm';

function Field({ label, children }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">{label}</label>
      {children}
    </div>
  );
}
