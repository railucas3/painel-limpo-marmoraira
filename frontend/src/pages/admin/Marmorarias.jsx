import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { Building2, ShieldAlert, CheckCircle, Trash2, Search, Plus, X, Loader2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { cn } from '../../utils/cn';

const emptyForm = {
  name: '', cnpj: '', owner_name: '', email: '', phone: '', address: '',
  owner_email: '', owner_password: '', plan_id: '',
};

const STATUS_CLS = {
  ACTIVE: 'bg-success/10 text-success',
  BLOCKED: 'bg-destructive/10 text-destructive',
  TRIAL: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
};

export default function Marmorarias() {
  const [marmorarias, setMarmorarias] = useState([]);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadMarmorarias();
    loadPlans();
  }, []);

  async function loadMarmorarias() {
    try {
      const response = await api.get('/admin/marmorarias');
      setMarmorarias(response.data.data);
    } catch (error) {
      toast.error('Erro ao carregar marmorarias');
    } finally {
      setLoading(false);
    }
  }

  async function loadPlans() {
    try {
      const response = await api.get('/admin/plans');
      setPlans(response.data.data || []);
    } catch (error) {
      /* planos são opcionais no formulário */
    }
  }

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleCreate(e) {
    e.preventDefault();
    if (!form.name || !form.email || !form.owner_email || !form.owner_password) {
      toast.error('Preencha nome, e-mail de contacto e login do dono');
      return;
    }
    setSaving(true);
    try {
      await api.post('/admin/marmorarias', { ...form, plan_id: form.plan_id || null });
      toast.success('Marmoraria criada com sucesso!');
      setShowCreate(false);
      setForm(emptyForm);
      loadMarmorarias();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Erro ao criar marmoraria');
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusToggle(id, currentStatus) {
    const newStatus = currentStatus === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE';
    try {
      await api.patch(`/admin/marmorarias/${id}/status`, { status: newStatus });
      toast.success(`Marmoraria ${newStatus === 'ACTIVE' ? 'ativada' : 'bloqueada'}!`);
      loadMarmorarias();
    } catch (error) {
      toast.error('Erro ao atualizar status');
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Tem certeza que deseja remover esta marmoraria?')) return;
    try {
      await api.delete(`/admin/marmorarias/${id}`);
      toast.success('Marmoraria removida!');
      loadMarmorarias();
    } catch (error) {
      toast.error('Erro ao remover marmoraria');
    }
  }

  const filtered = marmorarias.filter(
    (m) => m.name.toLowerCase().includes(searchTerm.toLowerCase()) || m.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex justify-between items-center gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Gerenciar Marmorarias</h1>
          <p className="text-muted-foreground mt-1">Onboarding de clientes, controlo de acesso e status</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground size-5" />
            <input
              type="text"
              placeholder="Buscar marmoraria…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2.5 bg-surface border border-border rounded-lg focus:ring-2 focus:ring-accent/30 outline-none w-64 text-sm"
            />
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground hover:bg-primary/90 font-semibold rounded-md transition-colors"
          >
            <Plus size={18} /> Nova Marmoraria
          </button>
        </div>
      </div>

      <div className="bg-surface rounded-xl shadow-sm border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-muted-foreground text-[10px] uppercase font-semibold tracking-widest border-b border-border">
                <th className="px-6 py-3">Marmoraria</th>
                <th className="px-6 py-3">E-mail</th>
                <th className="px-6 py-3">CNPJ</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((m) => (
                <tr key={m.id} className="border-b border-border last:border-none hover:bg-surface-muted transition-colors">
                  <td className="px-6 py-4 font-medium">{m.name}</td>
                  <td className="px-6 py-4 text-muted-foreground">{m.email}</td>
                  <td className="px-6 py-4 text-muted-foreground">{m.cnpj || '—'}</td>
                  <td className="px-6 py-4">
                    <span className={cn('px-2.5 py-1 rounded-full text-xs font-semibold', STATUS_CLS[m.status] || STATUS_CLS.TRIAL)}>{m.status}</span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleStatusToggle(m.id, m.status)}
                        className={cn(
                          'p-2 rounded-md transition-colors',
                          m.status === 'ACTIVE' ? 'bg-destructive/10 text-destructive hover:bg-destructive/20' : 'bg-success/10 text-success hover:bg-success/20'
                        )}
                        title={m.status === 'ACTIVE' ? 'Bloquear' : 'Ativar'}
                      >
                        {m.status === 'ACTIVE' ? <ShieldAlert size={18} /> : <CheckCircle size={18} />}
                      </button>
                      <button
                        onClick={() => handleDelete(m.id)}
                        className="p-2 bg-surface-muted text-muted-foreground hover:text-destructive rounded-md transition-colors"
                        title="Excluir"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan="5" className="px-6 py-16 text-center text-muted-foreground">
                    <div className="flex flex-col items-center">
                      <Building2 size={42} className="mb-4 text-muted-foreground/50" />
                      Nenhuma marmoraria encontrada
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 backdrop-blur-sm p-4" onClick={() => setShowCreate(false)}>
          <div className="w-full max-w-2xl rounded-2xl bg-card border border-border p-6 shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-primary p-2 text-primary-foreground"><Building2 size={20} /></div>
                <div>
                  <h2 className="text-xl font-bold">Nova Marmoraria</h2>
                  <p className="text-sm text-muted-foreground">Cria o tenant e o login do dono</p>
                </div>
              </div>
              <button onClick={() => setShowCreate(false)} className="rounded-md p-2 text-muted-foreground hover:bg-surface-muted hover:text-foreground"><X size={20} /></button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Field label="Nome da Marmoraria *" value={form.name} onChange={(v) => updateField('name', v)} />
                <Field label="CNPJ" value={form.cnpj} onChange={(v) => updateField('cnpj', v)} />
                <Field label="E-mail de contacto *" type="email" value={form.email} onChange={(v) => updateField('email', v)} />
                <Field label="Telefone" value={form.phone} onChange={(v) => updateField('phone', v)} />
                <Field label="Nome do dono" value={form.owner_name} onChange={(v) => updateField('owner_name', v)} />
                <Field label="Endereço" value={form.address} onChange={(v) => updateField('address', v)} />
              </div>

              <div className="rounded-xl border border-border bg-surface-muted p-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Login do dono (acesso ao painel)</p>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Field label="E-mail de login *" type="email" value={form.owner_email} onChange={(v) => updateField('owner_email', v)} />
                  <Field label="Senha (mín. 6) *" type="password" value={form.owner_password} onChange={(v) => updateField('owner_password', v)} />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Plano (opcional)</label>
                <select
                  value={form.plan_id}
                  onChange={(e) => updateField('plan_id', e.target.value)}
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm font-medium outline-none focus:ring-2 focus:ring-accent/30"
                >
                  <option value="">Sem plano (TRIAL)</option>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} — R$ {Number(p.price).toFixed(2)} / {p.duration_days}d</option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground">Ao escolher um plano, cria-se a subscrição ativa e regista-se o pagamento.</p>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="rounded-md border border-border px-4 py-2.5 font-semibold text-foreground hover:bg-surface-muted">Cancelar</button>
                <button type="submit" disabled={saving} className="flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                  {saving ? <Loader2 size={18} className="animate-spin" /> : <Plus size={18} />}
                  Criar Marmoraria
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, value, onChange, type = 'text' }) {
  return (
    <div className="space-y-1">
      <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm font-medium outline-none focus:ring-2 focus:ring-accent/30"
      />
    </div>
  );
}
