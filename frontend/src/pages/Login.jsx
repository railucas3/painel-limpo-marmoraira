import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { toast } from 'react-hot-toast';
import { Mail, Lock, ShieldCheck, ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import Mascot3D from '../components/brand/Mascot3D';

export default function Login() {
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [focusField, setFocusField] = useState(null); // 'email' | 'password' | null
  const [success, setSuccess] = useState(false);

  // Mascote vira de costas enquanto a senha está oculta (não espia)
  const coverEyes = focusField === 'password' && !showPwd;

  useEffect(() => setMounted(true), []);

  async function handleLogin(e) {
    e?.preventDefault();
    if (!email || !password) {
      toast.error('Preencha e-mail e senha');
      return;
    }
    setLoading(true);
    try {
      const u = await signIn({ email, password, role: isAdmin ? 'SUPER_ADMIN' : 'USER' });
      toast.success(`Bem-vindo, ${u.name}!`);
      setFocusField(null);
      setSuccess(true); // dispara a comemoração do mascote
      setTimeout(() => {
        navigate(u.role === 'SUPER_ADMIN' ? '/admin/dashboard' : '/dashboard');
      }, 1100);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Erro ao realizar login');
      setLoading(false);
    }
  }

  return (
    <div className="relative h-full overflow-auto bg-background text-foreground">
      {/* === Cenário de mármore animado === */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(60%_60%_at_20%_15%,color-mix(in_oklab,oklch(var(--accent))_18%,transparent),transparent),radial-gradient(50%_50%_at_85%_85%,color-mix(in_oklab,oklch(var(--accent))_12%,transparent),transparent)]" />
        <svg className="absolute inset-0 h-full w-full opacity-[0.35] dark:opacity-[0.25] text-accent" preserveAspectRatio="none" viewBox="0 0 1200 800">
          <defs>
            <linearGradient id="vein" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0" />
              <stop offset="50%" stopColor="currentColor" stopOpacity="0.6" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          <g>
            <path d="M-50 200 C 200 120, 380 320, 600 240 S 1050 180, 1300 280" stroke="url(#vein)" strokeWidth="1.2" fill="none" className="vein vein-1" />
            <path d="M-50 420 C 220 360, 420 560, 660 460 S 1080 420, 1300 520" stroke="url(#vein)" strokeWidth="1" fill="none" className="vein vein-2" />
            <path d="M-50 640 C 240 580, 460 760, 700 660 S 1100 620, 1300 700" stroke="url(#vein)" strokeWidth="0.8" fill="none" className="vein vein-3" />
            <path d="M-50 80 C 260 40, 500 220, 740 120 S 1100 60, 1300 140" stroke="url(#vein)" strokeWidth="0.6" fill="none" className="vein vein-4" />
          </g>
        </svg>
        <div className="absolute -left-24 top-1/3 h-72 w-72 rotate-12 rounded-3xl border border-border/60 bg-surface/50 shadow-2xl backdrop-blur-sm slab-a" />
        <div className="absolute -right-20 top-16 h-56 w-56 -rotate-6 rounded-2xl border border-border/60 bg-surface/40 shadow-xl backdrop-blur-sm slab-b" />
        <div className="absolute bottom-10 left-1/4 h-40 w-40 rotate-3 rounded-2xl border border-border/60 bg-surface/40 shadow-xl backdrop-blur-sm slab-c" />
        <div className="absolute inset-0">
          {Array.from({ length: 18 }).map((_, i) => (
            <span
              key={i}
              className="dust"
              style={{
                left: `${(i * 53) % 100}%`,
                top: `${(i * 37) % 100}%`,
                animationDelay: `${(i % 6) * 0.8}s`,
                animationDuration: `${8 + (i % 5) * 2}s`,
              }}
            />
          ))}
        </div>
      </div>

      <div className="mx-auto flex min-h-full max-w-6xl flex-col px-6 py-8 lg:px-10">
        <div className={`flex justify-center transition-all duration-1000 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'}`}>
          <Mascot3D focusField={focusField} coverEyes={coverEyes} celebrate={success} />
        </div>

        <main className="flex flex-1 items-center justify-center py-10">
          <div className="grid w-full grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-16">
            {/* Pitch */}
            <section className={`hidden flex-col justify-center lg:flex transition-all duration-1000 delay-150 ${mounted ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-6'}`}>
              <div className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-surface/60 px-3 py-1 text-xs text-muted-foreground backdrop-blur">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-70" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
                </span>
                orçamentos de marmoraria, sem fricção
              </div>
              <h1 className="mt-5 text-balance text-4xl font-semibold leading-[1.05] tracking-tight md:text-5xl">
                Esculpa o seu próximo
                <span className="relative ml-2 inline-block">
                  <span className="relative z-10 text-accent">orçamento</span>
                  <span className="absolute inset-x-0 bottom-1 -z-0 h-2 bg-accent/20" />
                </span>
                <br />
                em minutos.
              </h1>
              <p className="mt-5 max-w-md text-sm leading-relaxed text-muted-foreground">
                Calcule chapas, retalhos, bordas e mão-de-obra com a precisão de quem entende de pedra.
                Painel limpo, números honestos, controle total.
              </p>
              <ul className="mt-8 space-y-3 text-sm">
                {[
                  'Catálogo de pedras com m² e desperdício',
                  'Desenho técnico 2D + visualização 3D',
                  'Orçamentos exportáveis em PDF profissional',
                ].map((t, i) => (
                  <li
                    key={t}
                    className="flex items-center gap-3 opacity-0 animate-fade-up"
                    style={{ animationDelay: `${400 + i * 120}ms`, animationFillMode: 'forwards' }}
                  >
                    <span className="grid h-6 w-6 place-items-center rounded-md border border-border bg-surface text-accent">✓</span>
                    <span className="text-foreground/80">{t}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Form */}
            <section className={`mx-auto w-full max-w-md transition-all duration-1000 delay-200 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
              <div className="relative">
                <div className="absolute -inset-px rounded-2xl bg-gradient-to-br from-accent/40 via-transparent to-accent/20 opacity-60 blur-md" />
                <div className="relative rounded-2xl border border-border bg-card/90 p-7 shadow-xl backdrop-blur-xl">
                  <div className="mb-6">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xl font-semibold tracking-tight">
                        {isAdmin ? 'Acesso administrativo' : 'Entrar no painel'}
                      </h2>
                      {isAdmin && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-accent">
                          <ShieldCheck className="h-3 w-3" /> adm
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {isAdmin ? 'Use suas credenciais de administrador.' : 'Acesse sua conta para continuar seus orçamentos.'}
                    </p>
                  </div>

                  <form onSubmit={handleLogin} className="space-y-4">
                    <div className="group relative">
                      <label className="mb-1.5 block text-xs font-medium text-muted-foreground">E-mail</label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-accent" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          onFocus={() => setFocusField('email')}
                          onBlur={() => setFocusField((f) => (f === 'email' ? null : f))}
                          placeholder={isAdmin ? 'admin@zetto.app' : 'voce@marmoraria.com'}
                          className="h-11 w-full rounded-lg border border-input bg-background/60 pl-10 pr-3 text-sm outline-none transition-all placeholder:text-muted-foreground/70 focus:border-accent focus:ring-2 focus:ring-accent/25"
                        />
                      </div>
                    </div>

                    <div className="group relative">
                      <label className="mb-1.5 flex items-center justify-between text-xs font-medium text-muted-foreground">
                        <span>Senha</span>
                        <button type="button" onClick={() => toast('Fale com o administrador para redefinir.')} className="text-[11px] text-accent hover:underline">
                          esqueceu?
                        </button>
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-accent" />
                        <input
                          type={showPwd ? 'text' : 'password'}
                          required
                          minLength={4}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          onFocus={() => setFocusField('password')}
                          onBlur={() => setFocusField((f) => (f === 'password' ? null : f))}
                          placeholder="••••••••"
                          className="h-11 w-full rounded-lg border border-input bg-background/60 pl-10 pr-10 text-sm outline-none transition-all placeholder:text-muted-foreground/70 focus:border-accent focus:ring-2 focus:ring-accent/25"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPwd((v) => !v)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                          aria-label="mostrar senha"
                        >
                          {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground select-none">
                      <input type="checkbox" defaultChecked className="h-3.5 w-3.5 rounded border-border accent-[oklch(var(--accent))]" />
                      manter conectado neste dispositivo
                    </label>

                    <button
                      type="submit"
                      disabled={loading}
                      className="group relative mt-2 inline-flex h-11 w-full items-center justify-center gap-2 overflow-hidden rounded-lg bg-accent px-4 text-sm font-medium text-accent-foreground shadow-lg shadow-accent/20 transition-all hover:shadow-accent/40 active:scale-[0.99] disabled:opacity-70"
                    >
                      <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                      {loading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <>
                          {isAdmin ? 'Entrar como administrador' : 'Entrar'}
                          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                        </>
                      )}
                    </button>
                  </form>

                  <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-muted-foreground">
                    <span className="h-px flex-1 bg-border" />
                    ou
                    <span className="h-px flex-1 bg-border" />
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsAdmin((v) => !v)}
                    className="group flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-border bg-surface/60 px-4 text-sm font-medium transition-all hover:border-accent/50 hover:bg-accent/5"
                  >
                    <ShieldCheck className="h-4 w-4 text-accent transition-transform group-hover:rotate-[-6deg]" />
                    {isAdmin ? 'Voltar ao login padrão' : 'Entrar como administrador'}
                  </button>

                  <p className="mt-6 text-center text-xs text-muted-foreground">
                    Ainda não tem conta?{' '}
                    <button onClick={() => toast('Fale connosco para solicitar acesso.')} className="font-medium text-accent hover:underline">
                      solicitar acesso
                    </button>
                  </p>
                </div>
              </div>
            </section>
          </div>
        </main>

        <footer className="pt-6 text-center text-[11px] text-muted-foreground">
          © {new Date().getFullYear()} zetto · esculpido com precisão
        </footer>
      </div>
    </div>
  );
}
