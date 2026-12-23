'use client';

import React, { useEffect, useId, useState } from 'react';
import axios from 'axios';
import { LogOut, ShieldCheck, User, X } from 'lucide-react';
import { apiClient, setAccessToken } from '../lib/api-client';
import { useGarageStore } from '../stores/useGarageStore';

export interface AuthUserSummary {
  id: string;
  email: string;
  fullName: string;
  role: 'ADMIN' | 'SELLER' | 'CUSTOMER';
}

export interface AuthModalProps {
  open: boolean;
  user: AuthUserSummary | null;
  onClose: () => void;
  onAuthChange: (user: AuthUserSummary | null) => void;
  onNotify: (message: string) => void;
}

export function AuthModal({
  open,
  user,
  onClose,
  onAuthChange,
  onNotify,
}: AuthModalProps) {
  const titleId = useId();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setErrorMsg(null);
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const { data } = await apiClient.post<{
        accessToken: string;
        user: AuthUserSummary;
      }>('/auth/login', {
        email: email.trim(),
        password,
      });

      setAccessToken(data.accessToken);
      onAuthChange(data.user);

      try {
        await useGarageStore.getState().syncWithServer();
      } catch {
        // Si la sincronización falla temporalmente, conservar el garaje local.
      }

      onNotify(`Sesión iniciada como ${data.user.fullName}`);
      setPassword('');
      onClose();
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        if (err.response?.status === 429) {
          setErrorMsg('Demasiados intentos. Espera un momento e inténtalo de nuevo.');
        } else if (err.response?.status === 401 || err.response?.status === 400) {
          setErrorMsg('Correo o contraseña incorrectos.');
        } else {
          setErrorMsg('No fue posible conectar con el servidor de autenticación.');
        }
      } else {
        setErrorMsg('Error inesperado al iniciar sesión.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = () => {
    setAccessToken(null);
    onAuthChange(null);
    onNotify('Sesión cerrada.');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/80 backdrop-blur-sm"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 w-full max-w-md rounded-3xl border border-white/15 bg-[#0E1218] p-6 text-[#F8FAFC] shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C8F135]">
              Cuenta MotoCommerce
            </p>
            <h2 id={titleId} className="mt-1 font-display text-2xl font-bold">
              {user ? 'Tu perfil activo' : 'Iniciar sesión'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de cuenta"
            data-ux-target="auth-modal-close"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/15 bg-[#11151B] text-[#F8FAFC] transition hover:border-[#C8F135] hover:text-[#C8F135] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {user ? (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#11151B] p-4">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#C8F135]/15 text-[#C8F135]">
                <User className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#F8FAFC]">{user.fullName}</p>
                <p className="truncate text-xs text-[#8B95A5]">{user.email}</p>
                <span className="mt-1 inline-block rounded-md bg-[#C8F135] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#080A0D]">
                  {user.role}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-[#11151B] p-3 text-xs text-[#94A3B8]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#C8F135]" />
              <span>Tu garaje y tus órdenes están sincronizados con tu sesión JWT.</span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              data-ux-target="auth-logout"
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-[#11151B] px-4 py-2.5 text-sm font-semibold text-[#F8FAFC] transition hover:border-[#C8F135] hover:text-[#C8F135] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
            >
              <LogOut className="h-4 w-4" />
              <span>Cerrar sesión</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <p className="text-xs leading-relaxed text-[#8B95A5]">
              Ingresa para sincronizar tu garaje personal en todos tus dispositivos y
              consultar tus órdenes.
            </p>

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold uppercase tracking-[0.08em] text-[#94A3B8]"
              >
                Correo electrónico
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rider@motocommerce.local"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#11151B] px-3.5 text-sm text-[#F8FAFC] placeholder-[#647080] focus:border-[#C8F135] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold uppercase tracking-[0.08em] text-[#94A3B8]"
              >
                Contraseña
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={8}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#11151B] px-3.5 text-sm text-[#F8FAFC] placeholder-[#647080] focus:border-[#C8F135] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
              />
            </div>

            {errorMsg && (
              <p
                role="alert"
                className="rounded-xl border border-[#C8F135]/40 bg-[#11151B] px-3.5 py-2.5 text-xs font-medium text-[#C8F135]"
              >
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              data-ux-target="auth-submit"
              className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#C8F135] px-4 py-2.5 text-sm font-bold text-[#080A0D] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
            >
              {submitting ? 'Ingresando…' : 'Ingresar y sincronizar garaje'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
