import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  clearSecureToken,
  fetchMobileProfile,
  MobileAuthUser,
  mobileLogin,
  mobileRegister,
  syncMobileGarage,
} from '../../src/lib/mobile-api';
import { useMobileGarageStore } from '../../src/stores/useMobileGarageStore';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function AccountScreen() {
  const { bikes, activeId } = useMobileGarageStore();
  const [user, setUser] = useState<MobileAuthUser | null>(null);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    fetchMobileProfile()
      .then((profile) => setUser(profile))
      .finally(() => setBootstrapping(false));
  }, []);

  const handleSubmit = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const session =
        mode === 'login'
          ? await mobileLogin(email, password)
          : await mobileRegister({ fullName, email, password });
      setUser(session.user);
      setPassword('');
      setMessage('Sesión iniciada correctamente.');
    } catch (err: unknown) {
      setMessage(err instanceof Error ? err.message : 'Error de autenticación.');
    } finally {
      setBusy(false);
    }
  };

  const handleSync = async () => {
    const syncable = bikes
      .filter((b) => UUID_REGEX.test(b.modelId))
      .slice(0, 10)
      .map((b) => ({
        motorcycleModelId: b.modelId,
        year: b.year,
        isPrimary: b.id === activeId,
      }));
    if (syncable.length === 0) {
      setMessage('No hay modelos remotos con UUID para sincronizar.');
      return;
    }
    setBusy(true);
    try {
      const ok = await syncMobileGarage(syncable);
      setMessage(ok ? 'Garaje sincronizado con tu cuenta.' : 'Error al sincronizar.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await clearSecureToken();
    setUser(null);
    setMessage('Sesión cerrada.');
  };

  if (bootstrapping) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator color="#C8F135" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Text style={styles.eyebrow}>SESIÓN SEGURA</Text>
      <Text style={styles.title}>{user ? 'Tu perfil' : 'Mi Cuenta'}</Text>

      {user ? (
        <View style={styles.card}>
          <Text style={styles.nameText}>{user.fullName}</Text>
          <Text style={styles.emailText}>{user.email}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>{user.role}</Text>
          </View>

          <TouchableOpacity
            onPress={() => void handleSync()}
            disabled={busy}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>
              {busy ? 'Sincronizando…' : 'Sincronizar Mi Garaje'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => void handleLogout()}
            style={styles.secondaryBtn}
          >
            <Text style={styles.secondaryBtnText}>Cerrar sesión</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.card}>
          <View style={styles.tabRow}>
            <TouchableOpacity
              onPress={() => setMode('login')}
              style={[styles.tabBtn, mode === 'login' && styles.tabBtnActive]}
            >
              <Text
                style={[styles.tabText, mode === 'login' && styles.tabTextActive]}
              >
                Ingresar
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setMode('register')}
              style={[styles.tabBtn, mode === 'register' && styles.tabBtnActive]}
            >
              <Text
                style={[styles.tabText, mode === 'register' && styles.tabTextActive]}
              >
                Registrarme
              </Text>
            </TouchableOpacity>
          </View>

          {mode === 'register' && (
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="Nombre completo"
              placeholderTextColor="#647080"
              style={styles.input}
            />
          )}

          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="Correo electrónico"
            placeholderTextColor="#647080"
            autoCapitalize="none"
            keyboardType="email-address"
            style={styles.input}
          />

          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Contraseña (mín. 8 caracteres)"
            placeholderTextColor="#647080"
            secureTextEntry
            style={styles.input}
          />

          <TouchableOpacity
            onPress={() => void handleSubmit()}
            disabled={busy}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>
              {busy
                ? 'Procesando…'
                : mode === 'login'
                  ? 'Iniciar sesión'
                  : 'Crear cuenta'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {message && <Text style={styles.messageText}>{message}</Text>}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: '#080A0D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: { flex: 1, backgroundColor: '#080A0D', padding: 16 },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.6,
    color: '#C8F135',
    marginTop: 8,
  },
  title: { fontSize: 26, fontWeight: '700', color: '#F8FAFC', marginTop: 4, marginBottom: 16 },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: '#11151B',
    padding: 18,
    gap: 12,
  },
  tabRow: { flexDirection: 'row', gap: 8 },
  tabBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBtnActive: { backgroundColor: '#C8F135', borderColor: '#C8F135' },
  tabText: { fontSize: 12, fontWeight: '700', color: '#94A3B8' },
  tabTextActive: { color: '#080A0D' },
  input: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: '#080A0D',
    paddingHorizontal: 14,
    color: '#F8FAFC',
  },
  nameText: { fontSize: 18, fontWeight: '700', color: '#F8FAFC' },
  emailText: { fontSize: 13, color: '#8B95A5' },
  roleBadge: {
    alignSelf: 'flex-start',
    borderRadius: 6,
    backgroundColor: '#C8F135',
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  roleText: { fontSize: 10, fontWeight: '800', color: '#080A0D' },
  primaryBtn: {
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: '#C8F135',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontSize: 14, fontWeight: '700', color: '#080A0D' },
  secondaryBtn: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontSize: 13, fontWeight: '700', color: '#F8FAFC' },
  messageText: { marginTop: 14, fontSize: 13, color: '#C8F135', textAlign: 'center' },
});
