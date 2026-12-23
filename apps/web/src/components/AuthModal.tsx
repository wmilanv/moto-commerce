'use client';

import React, { useEffect, useId, useState } from 'react';
import axios from 'axios';
import Link from 'next/link';
import {
  LogOut,
  PackageCheck,
  Shield,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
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

type AuthMode = 'login' | 'register';

export function AuthModal({
  open,
  user,
  onClose,
  onAuthChange,
  onNotify,
}: AuthModalProps) {
  const titleId = useId();
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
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

  const isStaff = user?.role === 'ADMIN' || user?.role === 'SELLER';

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const payload =
        mode === 'login'
          ? { email: email.trim(), password }
          : {
              email: email.trim(),
              password,
              fullName: fullName.trim(),
              ...(phone.trim() ? { phone: phone.trim() } : {}),
            };

      const { data } = await apiClient.post<{
        accessToken: string;
        user: AuthUserSummary;
      }>(endpoint, payload);

      setAccessToken(data.accessToken);
      onAuthChange(data.user);

      try {
        await useGarageStore.getState().syncWithServer();
      } catch {
        // Si la sincronización falla temporalmente, conservar el garaje local.
      }

      onNotify(
        mode === 'login'
          ? `Sesión iniciada como ${data.user.fullName}`
          : `Cuenta creada: bienvenido, ${data.user.fullName}`,
      );
      setPassword('');
      onClose();
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        const status = err.response?.status;
        if (status === 429) {
          setErrorMsg('Demasiados intentos. Espera un momento e inténtalo de nuevo.');
        } else if (status === 409) {
          setErrorMsg('Ya existe una cuenta registrada con ese correo.');
        } else if (status === 401 || status === 400) {
          setErrorMsg(
            mode === 'login'
              ? 'Correo o contraseña incorrectos.'
              : 'Revisa los datos ingresados (contraseña mínimo 8 caracteres).',
          );
        } else {
          setErrorMsg('No fue posible conectar con el servidor de autenticación.');
        }
      } else {
        setErrorMsg('Error inesperado al autenticar.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await apiClient.post('/auth/logout', {});
    } catch {
      // Limpiar estado local igualmente.
    }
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
              {user
                ? 'Tu perfil activo'
                : mode === 'login'
                  ? 'Iniciar sesión'
                  : 'Crear cuenta'}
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

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Link
                href="/orders"
                onClick={onClose}
                data-ux-target="auth-link-orders"
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#11151B] px-3 py-2 text-xs font-semibold text-[#F8FAFC] transition hover:border-[#C8F135] hover:text-[#C8F135]"
              >
                <PackageCheck className="h-4 w-4 text-[#C8F135]" />
                <span>Mis pedidos</span>
              </Link>
              {isStaff && (
                <Link
                  href="/admin"
                  onClick={onClose}
                  data-ux-target="auth-link-admin"
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#C8F135]/40 bg-[#C8F135]/10 px-3 py-2 text-xs font-bold text-[#C8F135] transition hover:bg-[#C8F135]/20"
                >
                  <Shield className="h-4 w-4" />
                  <span>Panel Admin</span>
                </Link>
              )}
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-[#11151B] p-3 text-xs text-[#94A3B8]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#C8F135]" />
              <span>Tu garaje y tus órdenes están sincronizados con tu sesión JWT.</span>
            </div>

            <button
              type="button"
              onClick={() => void handleLogout()}
              data-ux-target="auth-logout"
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-[#11151B] px-4 py-2.5 text-sm font-semibold text-[#F8FAFC] transition hover:border-[#C8F135] hover:text-[#C8F135] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
            >
              <LogOut className="h-4 w-4" />
              <span>Cerrar sesión</span>
            </button>
          </div>
        ) : (
          <div className="mt-5">
            <div
              role="tablist"
              aria-label="Modo de autenticación"
              className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#11151B] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => {
                  setMode('login');
                  setErrorMsg(null);
                }}
                data-ux-target="auth-tab-login"
                className={`min-h-[44px] rounded-lg text-xs font-bold transition ${
                  mode === 'login'
                    ? 'bg-[#C8F135] text-[#080A0D]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => {
                  setMode('register');
                  setErrorMsg(null);
                }}
                data-ux-target="auth-tab-register"
                className={`min-h-[44px] rounded-lg text-xs font-bold transition ${
                  mode === 'register'
                    ? 'bg-[#C8F135] text-[#080A0D]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                Crear cuenta
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              {mode === 'register' && (
                <>
                  <div>
                    <label
                      htmlFor="auth-fullname"
                      className="block text-xs font-semibold uppercase tracking-[0.08em] text-[#94A3B8]"
                    >
                      Nombre completo
                    </label>
                    <input
                      id="auth-fullname"
                      type="text"
                      required
                      minLength={2}
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Camila Rodríguez"
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#11151B] px-3.5 text-sm text-[#F8FAFC] placeholder-[#647080] focus:border-[#C8F135] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="auth-phone"
                      className="block text-xs font-semibold uppercase tracking-[0.08em] text-[#94A3B8]"
                    >
                      Teléfono / WhatsApp (opcional)
                    </label>
                    <input
                      id="auth-phone"
                      type="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="300 123 4567"
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#11151B] px-3.5 text-sm text-[#F8FAFC] placeholder-[#647080] focus:border-[#C8F135] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F135]"
                    />
                  </div>
                </>
              )}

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
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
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
                {submitting
                  ? mode === 'login'
                    ? 'Ingresando…'
                    : 'Creando cuenta…'
                  : mode === 'login'
                    ? 'Ingresar y sincronizar garaje'
                    : 'Crear cuenta y entrar'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
