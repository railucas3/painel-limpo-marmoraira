import React, { createContext, useContext, useEffect, useState } from 'react';

/** Paleta de acento — espelha o seletor do design de referência (zetto).
 *  Cada cor guarda o tripleto OKLCH cru para os modos claro/escuro. */
export const ACCENTS = [
  { id: 'orange', label: 'Laranja Suave', light: '0.72 0.14 55', dark: '0.78 0.14 55', swatch: '#e89968' },
  { id: 'terracotta', label: 'Terracota', light: '0.62 0.14 35', dark: '0.7 0.14 35', swatch: '#c66a4a' },
  { id: 'amber', label: 'Âmbar', light: '0.78 0.15 80', dark: '0.82 0.15 80', swatch: '#e7b04a' },
  { id: 'olive', label: 'Verde Oliva', light: '0.62 0.11 125', dark: '0.72 0.12 125', swatch: '#8a9a55' },
  { id: 'rose', label: 'Rosé Queimado', light: '0.66 0.13 18', dark: '0.74 0.13 18', swatch: '#d07065' },
  { id: 'graphite', label: 'Grafite', light: '0.45 0.015 60', dark: '0.7 0.015 60', swatch: '#6b6760' },
];

const ThemeContext = createContext({});

export function ThemeProvider({ children }) {
  const [dark, setDark] = useState(
    () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );
  const [clean, setClean] = useState(
    () => typeof document !== 'undefined' && document.documentElement.classList.contains('clean')
  );
  const [accent, setAccent] = useState(
    () => (typeof localStorage !== 'undefined' && localStorage.getItem('accent')) || 'orange'
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    document.documentElement.classList.toggle('clean', clean);
    localStorage.setItem('clean', clean ? '1' : '0');
  }, [clean]);

  useEffect(() => {
    const a = ACCENTS.find((x) => x.id === accent) ?? ACCENTS[0];
    const val = dark ? a.dark : a.light;
    const root = document.documentElement.style;
    root.setProperty('--accent', val);
    root.setProperty('--ring', val);
    root.setProperty('--accent-foreground', dark ? '0.15 0.02 60' : '0.18 0.02 60');
    localStorage.setItem('accent', accent);
  }, [accent, dark]);

  return (
    <ThemeContext.Provider value={{ dark, setDark, clean, setClean, accent, setAccent, accents: ACCENTS }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
