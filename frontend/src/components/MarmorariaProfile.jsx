import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Building2, Save, Loader2, Phone, Mail, MapPin, FileText, Image as ImageIcon,
  Instagram, Facebook, Globe, MessageCircle, Clock, Hash, User,
} from 'lucide-react';
import api from '../services/api';
import { toast } from 'react-hot-toast';
import Spinner from './ui/Spinner';

const DAYS = [
  ['seg', 'Segunda'], ['ter', 'Terça'], ['qua', 'Quarta'], ['qui', 'Quinta'],
  ['sex', 'Sexta'], ['sab', 'Sábado'], ['dom', 'Domingo'],
];

const item = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 240, damping: 22 } } };
const container = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } };

function Field({ label, icon: Icon, value, onChange, type = 'text', placeholder, textarea }) {
  const base = `w-full rounded-lg border border-input bg-surface-muted py-3 ${Icon ? 'pl-10' : 'pl-4'} pr-4 text-sm font-medium outline-none focus:ring-2 focus:ring-accent/30 placeholder:text-muted-foreground/60`;
  return (
    <div className="space-y-1.5">
      <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</label>
      <div className="relative">
        {Icon && <Icon className="pointer-events-none absolute left-3.5 top-4 h-4 w-4 text-muted-foreground" />}
        {textarea ? (
          <textarea value={value || ''} onChange={(e) => onChange(e.target.value)} rows={3} placeholder={placeholder} className={base} />
        ) : (
          <input type={type} value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={base} />
        )}
      </div>
    </div>
  );
}

function SectionTitle({ icon: Icon, children }) {
  return (
    <div className="mb-5 flex items-center gap-2 text-sm font-bold">
      <Icon size={18} className="text-accent" /> {children}
    </div>
  );
}

export default function MarmorariaProfile() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(null);

  useEffect(() => { load(); }, []);

  async function load() {
    try {
      const res = await api.get('/marmoraria/profile');
      const d = res.data.data || {};
      setForm({
        name: d.name || '', owner_name: d.owner_name || '', cnpj: d.cnpj || '',
        email: d.email || '', phone: d.phone || '', address: d.address || '',
        logo_url: d.logo_url || '', description: d.description || '',
        social_links: d.social_links || {}, business_hours: d.business_hours || {},
      });
    } catch (e) {
      toast.error('Erro ao carregar o perfil');
      setForm({ social_links: {}, business_hours: {} });
    } finally {
      setLoading(false);
    }
  }

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setSocial = (k, v) => setForm((f) => ({ ...f, social_links: { ...f.social_links, [k]: v } }));
  const setHour = (k, v) => setForm((f) => ({ ...f, business_hours: { ...f.business_hours, [k]: v } }));

  async function handleSave() {
    setSaving(true);
    try {
      await api.put('/marmoraria/profile', form);
      toast.success('Perfil atualizado com sucesso!');
    } catch (e) {
      toast.error(e.response?.data?.message || 'Erro ao salvar o perfil');
    } finally {
      setSaving(false);
    }
  }

  if (loading || !form) return <Spinner center label="Carregando perfil…" size={40} />;

  const initials = (form.name || 'M').trim().slice(0, 2).toUpperCase();

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-6">
      <motion.div variants={item} className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Perfil da Marmoraria</h1>
          <p className="mt-1 text-sm text-muted-foreground">Identidade, contactos e presença online da sua empresa.</p>
        </div>
        <motion.button
          whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
          onClick={handleSave} disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-all disabled:opacity-60"
        >
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Guardar Alterações
        </motion.button>
      </motion.div>

      {/* Identidade */}
      <motion.div variants={item} className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <SectionTitle icon={Building2}>Identidade</SectionTitle>
        <div className="flex flex-col gap-6 md:flex-row">
          <div className="flex flex-col items-center gap-3">
            <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-2xl border border-border bg-accent/10">
              {form.logo_url
                ? <img src={form.logo_url} alt="logo" className="h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                : <span className="text-3xl font-bold text-accent">{initials}</span>}
            </div>
            <span className="text-[11px] font-medium text-muted-foreground">Pré-visualização</span>
          </div>
          <div className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="URL do Logo" icon={ImageIcon} value={form.logo_url} onChange={(v) => set('logo_url', v)} placeholder="https://…/logo.png" />
            <Field label="Nome da Marmoraria" icon={Building2} value={form.name} onChange={(v) => set('name', v)} />
            <Field label="Responsável" icon={User} value={form.owner_name} onChange={(v) => set('owner_name', v)} />
            <Field label="CNPJ" icon={Hash} value={form.cnpj} onChange={(v) => set('cnpj', v)} />
          </div>
        </div>
      </motion.div>

      {/* Contactos */}
      <motion.div variants={item} className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <SectionTitle icon={Phone}>Contactos</SectionTitle>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="E-mail" icon={Mail} type="email" value={form.email} onChange={(v) => set('email', v)} placeholder="contacto@marmoraria.com" />
          <Field label="Telefone" icon={Phone} value={form.phone} onChange={(v) => set('phone', v)} placeholder="(21) 90000-0000" />
          <div className="md:col-span-2"><Field label="Endereço" icon={MapPin} value={form.address} onChange={(v) => set('address', v)} placeholder="Rua, nº, cidade" /></div>
          <div className="md:col-span-2"><Field label="Descrição da Empresa" icon={FileText} textarea value={form.description} onChange={(v) => set('description', v)} placeholder="Conte um pouco sobre a sua marmoraria…" /></div>
        </div>
      </motion.div>

      {/* Redes sociais */}
      <motion.div variants={item} className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <SectionTitle icon={Globe}>Redes Sociais</SectionTitle>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Instagram" icon={Instagram} value={form.social_links.instagram} onChange={(v) => setSocial('instagram', v)} placeholder="@suamarmoraria" />
          <Field label="Facebook" icon={Facebook} value={form.social_links.facebook} onChange={(v) => setSocial('facebook', v)} placeholder="facebook.com/…" />
          <Field label="WhatsApp" icon={MessageCircle} value={form.social_links.whatsapp} onChange={(v) => setSocial('whatsapp', v)} placeholder="5521900000000" />
          <Field label="Website" icon={Globe} value={form.social_links.website} onChange={(v) => setSocial('website', v)} placeholder="https://…" />
        </div>
      </motion.div>

      {/* Horário */}
      <motion.div variants={item} className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <SectionTitle icon={Clock}>Horário de Funcionamento</SectionTitle>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {DAYS.map(([k, label]) => (
            <div key={k} className="flex items-center gap-3">
              <span className="w-20 shrink-0 text-sm font-semibold text-foreground/80">{label}</span>
              <input
                value={form.business_hours[k] || ''} onChange={(e) => setHour(k, e.target.value)}
                placeholder="08:00-18:00 / Fechado"
                className="flex-1 rounded-lg border border-input bg-surface-muted px-3 py-2 text-sm font-medium outline-none focus:ring-2 focus:ring-accent/30 placeholder:text-muted-foreground/60"
              />
            </div>
          ))}
        </div>
      </motion.div>
    </motion.div>
  );
}
