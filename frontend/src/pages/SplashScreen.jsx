import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';

export default function SplashScreen() {
  const { setUser, signOut } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    async function validateSession() {
      const token = localStorage.getItem('@Marmoraria:token');
      if (!token) {
        navigate('/login');
        return;
      }
      try {
        const response = await api.get('/users/profile');
        const { user } = response.data.data;
        setUser(user);
        localStorage.setItem('@Marmoraria:user', JSON.stringify(user));
        navigate(user.role === 'SUPER_ADMIN' ? '/admin/dashboard' : '/dashboard');
      } catch (error) {
        console.error('Validation error:', error);
        signOut();
        navigate('/login');
      }
    }
    // Pequeno atraso para a animação de abertura respirar antes de redirecionar.
    const t = setTimeout(validateSession, 1500);
    return () => clearTimeout(t);
  }, [navigate, setUser, signOut]);

  const letters = ['Z', 'e', 't', 't', 'o'];

  return (
    <div className="relative flex h-full flex-col items-center justify-center overflow-hidden bg-background text-foreground">
      <style>{`
        @keyframes zt-rise {
          0%   { opacity: 0; transform: translateY(28px) scale(0.92); filter: blur(8px); }
          60%  { opacity: 1; filter: blur(0); }
          100% { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); }
        }
        @keyframes zt-mark {
          0%   { opacity: 0; transform: scale(0.4) rotate(-12deg); }
          100% { opacity: 1; transform: scale(1) rotate(0); }
        }
        @keyframes zt-line { 0% { transform: scaleX(0); } 100% { transform: scaleX(1); } }
        @keyframes zt-glow { 0%,100% { opacity: 0.35; } 50% { opacity: 0.7; } }
        @keyframes zt-fade { to { opacity: 1; transform: translateY(0); } }
        .zt-letter { display: inline-block; opacity: 0; animation: zt-rise 0.9s cubic-bezier(0.22,1,0.36,1) forwards; }
        .zt-mark { animation: zt-mark 0.9s cubic-bezier(0.34,1.56,0.64,1) forwards; }
        .zt-line { transform-origin: center; animation: zt-line 0.8s cubic-bezier(0.22,1,0.36,1) 0.7s forwards; transform: scaleX(0); }
        .zt-glow { animation: zt-glow 3s ease-in-out infinite; }
        .zt-tag, .zt-load { opacity: 0; transform: translateY(8px); animation: zt-fade 0.6s ease forwards 1.1s; }
      `}</style>

      {/* fundo: brilho de acento + veios sutis */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="zt-glow absolute inset-0 bg-[radial-gradient(55%_45%_at_50%_42%,color-mix(in_oklab,oklch(var(--accent))_20%,transparent),transparent)]" />
        <svg className="absolute inset-0 h-full w-full text-accent opacity-[0.12]" preserveAspectRatio="none" viewBox="0 0 1200 800">
          <path d="M-50 280 C 260 200, 520 420, 760 320 S 1100 260, 1300 360" stroke="currentColor" strokeWidth="1.2" fill="none" />
          <path d="M-50 520 C 240 460, 480 640, 720 540 S 1120 500, 1300 600" stroke="currentColor" strokeWidth="0.8" fill="none" />
        </svg>
      </div>

      {/* marca */}
      <div className="zt-mark mb-7 grid size-16 place-items-center rounded-2xl border border-border bg-surface shadow-xl">
        <svg viewBox="0 0 48 48" className="size-9 text-accent" fill="none">
          <path d="M14 15 H34 L16 33 H34" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>

      {/* wordmark Zetto */}
      <div className="relative">
        <h1 className="select-none text-6xl font-extrabold tracking-tight md:text-7xl" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
          {letters.map((ch, i) => (
            <span
              key={i}
              className="zt-letter"
              style={{ animationDelay: `${0.15 + i * 0.09}s`, color: i === 0 ? 'oklch(var(--accent))' : undefined }}
            >
              {ch}
            </span>
          ))}
        </h1>
        <div className="zt-line mx-auto mt-2 h-[3px] w-full rounded-full bg-gradient-to-r from-transparent via-accent to-transparent" />
      </div>

      <p className="zt-tag mt-5 text-[11px] font-medium uppercase tracking-[0.42em] text-muted-foreground">
        Orçamentos de Marmoraria
      </p>

      <div className="zt-load mt-10 flex items-center gap-2.5">
        <span className="size-1.5 animate-bounce rounded-full bg-accent [animation-delay:-0.3s]" />
        <span className="size-1.5 animate-bounce rounded-full bg-accent [animation-delay:-0.15s]" />
        <span className="size-1.5 animate-bounce rounded-full bg-accent" />
      </div>
    </div>
  );
}
