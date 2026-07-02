import React, { createContext, useState, useContext, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext({});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadStorageData() {
      const storageUser = localStorage.getItem('@Marmoraria:user');
      const storageToken = localStorage.getItem('@Marmoraria:token');

      if (storageUser && storageToken) {
        setUser(JSON.parse(storageUser));
      }
      setLoading(false);
    }

    loadStorageData();
  }, []);

  async function signIn({ email, password, role }) {
    const response = await api.post('/auth/login', { email, password, role });
    
    const { user: userData, accessToken, refreshToken } = response.data.data;

    setUser(userData);
    localStorage.setItem('@Marmoraria:user', JSON.stringify(userData));
    localStorage.setItem('@Marmoraria:token', accessToken);
    localStorage.setItem('@Marmoraria:refreshToken', refreshToken);

    return userData;
  }

  function signOut() {
    const refreshToken = localStorage.getItem('@Marmoraria:refreshToken');
    api.post('/auth/logout', { refreshToken }).catch(console.error);

    localStorage.removeItem('@Marmoraria:token');
    localStorage.removeItem('@Marmoraria:refreshToken');
    localStorage.removeItem('@Marmoraria:user');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ signed: !!user, user, loading, signIn, signOut, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  return context;
}
