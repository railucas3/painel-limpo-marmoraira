import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { toast } from 'react-hot-toast';
import { Plus, Search, Wrench, X, Edit2, Trash2 } from 'lucide-react';
import Spinner from './ui/Spinner';
import EmptyState from './ui/EmptyState';

export default function ServiceManager() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({ name: '', price: '' });

  useEffect(() => {
    loadServices();
  }, []);

  async function loadServices() {
    try {
      const response = await api.get('/marmoraria/services');
      setServices(response.data.data);
    } catch (error) {
      toast.error('Erro ao carregar serviços');
    } finally {
      setLoading(false);
    }
  }

  function openCreate() {
    setEditingId(null);
    setFormData({ name: '', price: '' });
    setIsModalOpen(true);
  }

  function openEdit(service) {
    setEditingId(service.id);
    setFormData({ name: service.name || '', price: service.price ?? '' });
    setIsModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      if (editingId) {
        await api.put(`/marmoraria/services/${editingId}`, formData);
        toast.success('Serviço atualizado com sucesso!');
      } else {
        await api.post('/marmoraria/services', formData);
        toast.success('Serviço adicionado com sucesso!');
      }
      setIsModalOpen(false);
      setEditingId(null);
      setFormData({ name: '', price: '' });
      loadServices();
    } catch (error) {
      toast.error('Erro ao salvar serviço');
    }
  }

  async function handleDelete(service) {
    if (!window.confirm(`Remover o serviço "${service.name}"?`)) return;
    try {
      await api.delete(`/marmoraria/services/${service.id}`);
      toast.success('Serviço removido com sucesso!');
      loadServices();
    } catch (error) {
      toast.error('Erro ao remover serviço');
    }
  }

  const filteredServices = services.filter((service) =>
    (service.name || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-view">
      <div className="flex flex-wrap gap-4 justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Serviços Adicionais</h1>
          <p className="text-muted-foreground text-sm mt-1">Gerencie os serviços oferecidos pela sua marmoraria</p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground font-semibold rounded-md hover:bg-primary/90 transition-all shadow-sm"
        >
          <Plus size={18} /> Novo Serviço
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
        <input
          type="text"
          placeholder="Buscar por nome…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 bg-surface border border-border rounded-lg focus:ring-2 focus:ring-accent/30 outline-none text-sm"
        />
      </div>

      {loading ? (
        <Spinner center label="Carregando serviços…" size={40} />
      ) : filteredServices.length === 0 ? (
        <EmptyState
          icon={Wrench}
          title="Nenhum serviço encontrado"
          description="Adicione serviços como polimento, instalação ou acabamentos ao seu catálogo."
          action={
            <button onClick={openCreate} className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground font-semibold rounded-md hover:bg-primary/90 transition-all">
              <Plus size={18} /> Novo Serviço
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredServices.map((service) => (
            <div key={service.id} className="group bg-card rounded-xl border border-border shadow-sm overflow-hidden hover:shadow-md transition-all">
              <div className="h-24 bg-surface-muted flex items-center justify-center border-b border-border relative">
                <div className="size-16 bg-surface rounded-xl shadow-sm grid place-items-center text-accent">
                  <Wrench size={30} />
                </div>
                <div className="absolute top-3 right-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => openEdit(service)} title="Editar serviço" className="p-2 bg-surface text-muted-foreground hover:text-accent rounded-lg shadow-sm">
                    <Edit2 size={15} />
                  </button>
                  <button onClick={() => handleDelete(service)} title="Remover serviço" className="p-2 bg-surface text-muted-foreground hover:text-destructive rounded-lg shadow-sm">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
              <div className="p-6">
                <h3 className="font-semibold mb-2">{service.name}</h3>
                <p className="text-2xl font-bold tracking-tight">
                  R$ {parseFloat(service.price || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">Preço fixo</p>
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
              <h3 className="text-lg font-semibold">{editingId ? 'Editar Serviço' : 'Cadastrar Novo Serviço'}</h3>
              <button onClick={() => { setIsModalOpen(false); setEditingId(null); }} className="text-muted-foreground hover:text-foreground">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">Nome do Serviço</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2.5 bg-surface-muted border border-border rounded-lg outline-none focus:ring-2 focus:ring-accent/30 text-sm"
                  placeholder="Ex: Polimento"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">Preço</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  className="w-full px-4 py-2.5 bg-surface-muted border border-border rounded-lg outline-none focus:ring-2 focus:ring-accent/30 text-sm"
                  placeholder="0,00"
                />
              </div>
              <button type="submit" className="w-full py-3 bg-primary text-primary-foreground font-semibold rounded-md hover:bg-primary/90 transition-all mt-2">
                {editingId ? 'Atualizar Serviço' : 'Salvar Serviço'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
