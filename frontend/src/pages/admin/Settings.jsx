import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { Save, AlertTriangle, ShieldCheck } from 'lucide-react';
import { toast } from 'react-hot-toast';
import Spinner from '../../components/ui/Spinner';
import { cn } from '../../utils/cn';

export default function Settings() {
  const [settings, setSettings] = useState({ maintenance_mode: false, contact_email: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function loadSettings() {
      try {
        const response = await api.get('/admin/settings');
        if (response.data.data) setSettings(response.data.data);
      } catch (error) {
        toast.error('Erro ao carregar configurações');
      } finally {
        setLoading(false);
      }
    }
    loadSettings();
  }, []);

  async function handleSave() {
    setSaving(true);
    try {
      await api.put('/admin/settings', settings);
      toast.success('Configurações salvas!');
    } catch (error) {
      toast.error('Erro ao salvar configurações');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner center label="Carregando…" size={40} />;

  return (
    <div className="p-8 max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Configurações do Sistema</h1>
        <p className="text-muted-foreground mt-1">Ajustes globais e manutenção</p>
      </div>

      <div className="bg-surface rounded-xl shadow-sm border border-border p-8 space-y-8">
        <div className="flex items-center justify-between p-4 bg-amber-500/10 rounded-xl border border-amber-500/30">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-amber-500/15 text-amber-600 dark:text-amber-400 rounded-lg">
              <AlertTriangle size={22} />
            </div>
            <div>
              <p className="font-semibold">Modo Manutenção</p>
              <p className="text-sm text-muted-foreground">Bloqueia o acesso de todos os usuários (exceto admins)</p>
            </div>
          </div>
          <button
            onClick={() => setSettings({ ...settings, maintenance_mode: !settings.maintenance_mode })}
            className={cn(
              'relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0',
              settings.maintenance_mode ? 'bg-amber-500' : 'bg-border'
            )}
          >
            <span className={cn('inline-block h-4 w-4 transform rounded-full bg-white transition-transform', settings.maintenance_mode ? 'translate-x-6' : 'translate-x-1')} />
          </button>
        </div>

        <div className="space-y-4">
          <h3 className="text-lg font-bold flex items-center gap-2">
            <ShieldCheck className="text-accent" size={20} />
            Configurações Gerais
          </h3>

          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-2">E-mail de Contato do Suporte</label>
            <input
              type="email"
              value={settings.contact_email || ''}
              onChange={(e) => setSettings({ ...settings, contact_email: e.target.value })}
              className="w-full px-4 py-2.5 bg-surface-muted border border-border rounded-lg focus:ring-2 focus:ring-accent/30 outline-none text-sm"
              placeholder="suporte@sistema.com"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-border">
          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full py-3 bg-primary text-primary-foreground hover:bg-primary/90 font-semibold rounded-md transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Save size={18} />
            {saving ? 'Salvando…' : 'Salvar Alterações'}
          </button>
        </div>
      </div>
    </div>
  );
}
