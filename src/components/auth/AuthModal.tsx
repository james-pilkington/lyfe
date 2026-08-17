import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { AntDesign } from '@expo/vector-icons';
import { X } from 'lucide-react-native';
import {
  signInWithEmail,
  signUpWithEmail,
  signInWithGoogleWeb,
  signInWithGoogleCredential,
} from '../../services/auth.service';
import { GOOGLE_IOS_CLIENT_ID } from '../../config/firebaseConfig';

// Required so the auth session completes correctly on web after the OAuth redirect.
WebBrowser.maybeCompleteAuthSession();

type Tab = 'login' | 'signup';

interface Props {
  visible: boolean;
  initialTab?: Tab;
  onClose: () => void;
}

function friendlyError(code: string): string {
  const map: Record<string, string> = {
    'auth/invalid-email': 'Invalid email address.',
    'auth/user-not-found': 'No account found with this email.',
    'auth/wrong-password': 'Incorrect password.',
    'auth/invalid-credential': 'Incorrect email or password.',
    'auth/email-already-in-use': 'An account with this email already exists.',
    'auth/weak-password': 'Password must be at least 6 characters.',
    'auth/too-many-requests': 'Too many attempts. Please try again later.',
    'auth/network-request-failed': 'Network error. Check your connection.',
  };
  return map[code] ?? 'Something went wrong. Please try again.';
}

export function AuthModal({ visible, initialTab = 'login', onClose }: Props) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // expo-auth-session Google provider — used for native OAuth.
  // On web we use Firebase's signInWithPopup instead.
  // expo-auth-session requires webClientId to be defined on web even though
  // we never call promptAsync() on web — we use signInWithGoogleWeb() (signInWithPopup) instead.
  const [, , promptAsync] = Google.useAuthRequest({
    iosClientId: GOOGLE_IOS_CLIENT_ID,
    webClientId: Platform.OS === 'web' ? 'not-used-on-web' : undefined,
    scopes: ['email', 'profile'],
  });

  // Reset form state whenever the modal opens or the initial tab changes.
  useEffect(() => {
    if (visible) {
      setTab(initialTab);
      setEmail('');
      setPassword('');
      setConfirmPassword('');
      setError(null);
    }
  }, [visible, initialTab]);

  const handleEmailAuth = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }
    if (tab === 'signup' && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      if (tab === 'login') {
        await signInWithEmail(email.trim(), password);
      } else {
        await signUpWithEmail(email.trim(), password);
      }
      onClose();
    } catch (e: unknown) {
      const err = e as { code?: string; message?: string };
      setError(friendlyError(err.code ?? err.message ?? ''));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      if (Platform.OS === 'web') {
        await signInWithGoogleWeb();
        onClose();
      } else {
        // promptAsync opens the system browser and returns once the user
        // completes or cancels the OAuth flow.
        const result = await promptAsync();
        if (result.type === 'success') {
          const idToken = result.params.id_token ?? null;
          const accessToken = result.params.access_token;
          await signInWithGoogleCredential(idToken, accessToken);
          onClose();
        } else if (result.type === 'error') {
          setError(result.error?.message ?? 'Google sign-in failed. Please try again.');
        }
        // 'cancel' and 'dismiss' — user backed out, no error needed.
      }
    } catch (e: unknown) {
      const err = e as { message?: string };
      setError(err.message ?? 'Google sign-in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {/* Tapping the backdrop closes the modal */}
      <Pressable style={styles.backdrop} onPress={onClose}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.kvWrapper}
        >
          {/* Stop touch propagation so taps inside the card don't close it */}
          <Pressable style={[styles.card, cardShadow]} onPress={(e) => e.stopPropagation()}>

            {/* ── Card header ─────────────────────────────── */}
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>
                {tab === 'login' ? 'Welcome back' : 'Create account'}
              </Text>
              <TouchableOpacity onPress={onClose} hitSlop={12}>
                <X size={24} color="#64748b" />
              </TouchableOpacity>
            </View>

            {/* ── Tabs ─────────────────────────────────────── */}
            <View style={styles.tabRow}>
              {(['login', 'signup'] as Tab[]).map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[styles.tabBtn, tab === t && styles.tabBtnActive]}
                  onPress={() => { setTab(t); setError(null); }}
                >
                  <Text style={[styles.tabLabel, tab === t && styles.tabLabelActive]}>
                    {t === 'login' ? 'Log In' : 'Sign Up'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* ── Form ─────────────────────────────────────── */}
            <View style={styles.form}>
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Email</Text>
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  placeholderTextColor="#94a3b8"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Password</Text>
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry
                  editable={!loading}
                />
              </View>

              {tab === 'signup' && (
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Confirm Password</Text>
                  <TextInput
                    style={styles.input}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    placeholder="••••••••"
                    placeholderTextColor="#94a3b8"
                    secureTextEntry
                    editable={!loading}
                  />
                </View>
              )}

              {error ? <Text style={styles.error}>{error}</Text> : null}

              {/* Primary CTA */}
              <TouchableOpacity
                style={[styles.primaryBtn, loading && styles.btnDisabled]}
                onPress={handleEmailAuth}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryBtnText}>
                    {tab === 'login' ? 'Log In' : 'Create Account'}
                  </Text>
                )}
              </TouchableOpacity>

              {/* Divider */}
              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or</Text>
                <View style={styles.dividerLine} />
              </View>

              {/* Google */}
              <TouchableOpacity
                style={[styles.googleBtn, loading && styles.btnDisabled]}
                onPress={handleGoogleSignIn}
                disabled={loading}
              >
                <AntDesign name="google" size={18} color="#4285f4" />
                <Text style={styles.googleBtnText}>Continue with Google</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

// ── Shadow — web uses CSS boxShadow; native uses the shadow* props ───────────
// react-native-web deprecates shadow* in favour of the CSS boxShadow string.
const cardShadow: object =
  Platform.OS === 'web'
    ? { boxShadow: '0 8px 24px rgba(0,0,0,0.15)' }
    : {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.15,
        shadowRadius: 24,
        elevation: 8,
      };

// ── Styles ──────────────────────────────────────────────────────────────────

const INDIGO = '#6366f1';
const SLATE_900 = '#0f172a';
const SLATE_500 = '#64748b';
const SLATE_400 = '#94a3b8';
const SLATE_200 = '#e2e8f0';
const SLATE_50 = '#f8fafc';

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  kvWrapper: {
    width: '100%',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 24,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: SLATE_900,
  },
  tabRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: SLATE_200,
    marginBottom: 20,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
  },
  tabBtnActive: {
    borderBottomWidth: 2,
    borderBottomColor: INDIGO,
    marginBottom: -1,
  },
  tabLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: SLATE_400,
  },
  tabLabelActive: {
    color: INDIGO,
    fontWeight: '700',
  },
  form: {
    gap: 12,
  },
  fieldGroup: {
    gap: 4,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: SLATE_500,
  },
  input: {
    height: 46,
    borderWidth: 1.5,
    borderColor: SLATE_200,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 15,
    color: SLATE_900,
    backgroundColor: SLATE_50,
  },
  error: {
    fontSize: 13,
    color: '#ef4444',
    textAlign: 'center',
  },
  primaryBtn: {
    height: 50,
    backgroundColor: INDIGO,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  btnDisabled: {
    opacity: 0.55,
  },
  primaryBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: SLATE_200,
  },
  dividerText: {
    fontSize: 13,
    color: SLATE_400,
  },
  googleBtn: {
    height: 50,
    borderWidth: 1.5,
    borderColor: SLATE_200,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    gap: 10,
  },
  googleBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: SLATE_900,
  },
});
