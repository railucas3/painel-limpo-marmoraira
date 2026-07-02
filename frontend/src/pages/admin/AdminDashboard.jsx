import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { Users, Building2, TrendingUp, Clock } from 'lucide-react';
import Spinner from '../../components/ui/Spinner';
import { cn } from '../../utils/cn';

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [recentSubs, setRecentSubs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const response = await api.get('/admin/stats');
        setStats(response.data.data.stats);
        setRecentSubs(response.data.data.recentSubscriptions);
      } catch (error) {
        console.error('Error loading stats:', error);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  if (loading) return <Spinner center label="Carregando…" size={40} />;

  const cards = [
    { title: 'Total Marmorarias', value: stats?.totalMarmorarias ?? 0, icon: Building2 },
    { title: 'Ativas', value: stats?.activeMarmorarias ?? 0, icon: Users },
    { title: 'Receita Total', value: `R$ ${Number(stats?.totalRevenue || 0).toFixed(2)}`, icon: TrendingUp },
  ];

  return (
    <div className="p-8 space-y-8 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard Administrativo</h1>
        <p className="text-muted-foreground mt-1">Visão geral do sistema</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {cards.map((card, index) => (
          <div key={index} className="bg-surface p-6 rounded-xl shadow-sm border border-border flex items-center gap-4">
            <div className="size-12 rounded-lg bg-accent/10 text-accent grid place-items-center">
              <card.icon size={22} />
            </div>
            <div>
              <p className="text-sm text-muted-foreground font-medium">{card.title}</p>
              <p className="text-2xl font-bold">{card.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-surface rounded-xl shadow-sm border border-border overflow-hidden">
        <div className="p-6 border-b border-border flex items-center justify-between">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Clock className="text-muted-foreground" size={20} />
            Assinaturas Recentes
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-muted-foreground text-[10px] uppercase font-semibold tracking-widest border-b border-border">
                <th className="px-6 py-3">Marmoraria</th>
                <th className="px-6 py-3">Plano</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Início</th>
              </tr>
            </thead>
            <tbody>
              {recentSubs.map((sub) => (
                <tr key={sub.id} className="border-b border-border last:border-none hover:bg-surface-muted transition-colors">
                  <td className="px-6 py-4 font-medium">{sub.marmoraria_name}</td>
                  <td className="px-6 py-4 text-muted-foreground">{sub.plan_name}</td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      'px-2.5 py-1 rounded-full text-xs font-semibold',
                      sub.status === 'ACTIVE' ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'
                    )}>
                      {sub.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-muted-foreground">{new Date(sub.start_date).toLocaleDateString('pt-BR')}</td>
                </tr>
              ))}
              {recentSubs.length === 0 && (
                <tr><td colSpan="4" className="px-6 py-12 text-center text-muted-foreground">Nenhuma assinatura recente</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
