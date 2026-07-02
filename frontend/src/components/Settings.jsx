import React, { useState, useEffect } from 'react';
import { Building, Mail, Database, Save, Gem, Wrench, FileText, TrendingUp } from 'lucide-react';
import { toast } from 'react-hot-toast';
import api from '../services/api';
import Spinner from './ui/Spinner';

const labelCls = 'block text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-1.5';
const inputCls = 'w-full px-4 py-3 bg-surface-muted border border-border rounded-lg outline-none focus:ring-2 focus:ring-accent/30 text-sm';

export default function Settings() {
  const [profile, setProfile] = useState(null);
  const [company, setCompany] = useState({ name: '', phone: '', email: '', address: '' });
  const [stats, setStats] = useState({ stones: 0, services: 0, quotes: 0, revenue: 0 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // SMTP é apenas um esboço visual — ainda não há backend de envio de e-mail.
  const [smtp, setSmtp] = useState({ from: '', host: '', port: '', secure: false, user: '', pass: '' });

  useEffect(() => {
    (async () => {
      try {
        const [profileRes, stonesRes, servicesRes, quotesRes] = await Promise.all([
          api.get('/marmoraria/profile'),
          api.get('/marmoraria/stones'),
          api.get('/marmoraria/services'),
          api.get('/marmoraria/quotes'),
        ]);
        const p = profileRes.data.data || {};
        setProfile(p);
        setCompany({ name: p.name || '', phone: p.phone || '', email: p.email || '', address: p.address || '' });
        const quotes = quotesRes.data.data || [];
        setStats({
          stones: (stonesRes.data.data || []).length,
          services: (servicesRes.data.data || []).length,
          quotes: quotes.length,
          revenue: quotes.reduce((s, q) => s + (parseFloat(q.total) || 0), 0),
        });
      } catch (error) {
        toast.error('Erro ao carregar configurações');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function handleSaveCompany() {
    setSaving(true);
    try {
      // Mescla com o perfil existente para não apagar outros campos.
      await api.put('/marmoraria/profile', { ...(profile || {}), ...company });
      toast.success('Informações da empresa salvas com sucesso!');
    } catch (error) {
      toast.error('Erro ao salvar informações');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner center label="Carregando…" size={40} />;

  const brl = (v) => `R$ ${Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
  const statCards = [
    { label: 'Total de Pedras', value: stats.stones, icon: Gem },
    { label: 'Total de Serviços', value: stats.services, icon: Wrench },
    { label: 'Total de Orçamentos', value: stats.quotes, icon: FileText },
    { label: 'Receita Total', value: brl(stats.revenue), icon: TrendingUp, accent: true },
  ];

  return (
    <div className="space-y-6 animate-view">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Configurações</h1>
        <p className="text-muted-foreground text-sm mt-1">Gerencie as preferências e informações da sua marmoraria</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Informações da empresa (sincronizadas com o perfil) */}
        <div className="bg-card p-8 rounded-2xl border border-border shadow-sm">
          <h3 className="text-lg font-bold mb-6 flex items-center gap-2">
            <Building size={20} className="text-accent" /> Informações da Empresa
          </h3>
          <div className="space-y-4">
            <div>
              <label className={labelCls}>Nome da Empresa</label>
              <input type="text" value={company.name} onChange={(e) => setCompany({ ...company, name: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Telefone</label>
              <input type="text" value={company.phone} onChange={(e) => setCompany({ ...company, phone: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>E-mail</label>
              <input type="email" value={company.email} onChange={(e) => setCompany({ ...company, email: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Endereço</label>
              <input type="text" value={company.address} onChange={(e) => setCompany({ ...company, address: e.target.value })} className={inputCls} />
            </div>
            <button
              onClick={handleSaveCompany}
              disabled={saving}
              className="w-full py-3 bg-primary text-primary-foreground font-semibold rounded-md hover:bg-primary/90 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Save size={18} /> {saving ? 'Salvando…' : 'Salvar Informações'}
            </button>
          </div>
        </div>

        {/* SMTP — esboço (ainda não funcional) */}
        <div className="bg-card p-8 rounded-2xl border border-border shadow-sm relative">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Mail size={20} className="text-accent" /> Configuração de E-mail (SMTP)
            </h3>
            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">Em breve</span>
          </div>
          <p className="text-sm text-muted-foreground mb-4">
            O envio automático de orçamentos por e-mail ainda não está disponível. Os campos abaixo são apenas uma prévia da configuração.
          </p>
          <fieldset disabled className="space-y-4 opacity-60">
            <div>
              <label className={labelCls}>Remetente</label>
              <input type="text" placeholder="Nome <email@exemplo.com>" value={smtp.from} onChange={(e) => setSmtp({ ...smtp, from: e.target.value })} className={inputCls} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Host SMTP</label>
                <input type="text" placeholder="smtp.exemplo.com" value={smtp.host} onChange={(e) => setSmtp({ ...smtp, host: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Porta</label>
                <input type="number" placeholder="587" value={smtp.port} onChange={(e) => setSmtp({ ...smtp, port: e.target.value })} className={inputCls} />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <input type="checkbox" checked={smtp.secure} onChange={(e) => setSmtp({ ...smtp, secure: e.target.checked })} className="size-4 accent-[oklch(var(--accent))]" />
              Usar SSL/TLS
            </label>
            <div>
              <label className={labelCls}>Usuário SMTP</label>
              <input type="text" placeholder="usuario@exemplo.com" value={smtp.user} onChange={(e) => setSmtp({ ...smtp, user: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Senha SMTP</label>
              <input type="password" placeholder="••••••••" value={smtp.pass} onChange={(e) => setSmtp({ ...smtp, pass: e.target.value })} className={inputCls} />
            </div>
          </fieldset>
        </div>

        {/* Estatísticas reais */}
        <div className="lg:col-span-2 bg-card p-8 rounded-2xl border border-border shadow-sm">
          <h3 className="text-lg font-bold mb-6 flex items-center gap-2">
            <Database size={20} className="text-accent" /> Estatísticas
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {statCards.map((s) => (
              <div key={s.label} className="text-center p-5 bg-surface-muted rounded-xl">
                <div className="mx-auto mb-3 size-9 grid place-items-center rounded-lg bg-accent/10 text-accent">
                  <s.icon size={18} />
                </div>
                <p className={`text-2xl font-bold mb-1 ${s.accent ? 'text-accent' : ''}`}>{s.value}</p>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
