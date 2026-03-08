import React, { useState } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { AuthModal } from '../components/auth/AuthModal';
import { TabBar, TabId } from '../navigation/TabBar';
import { HomeScreen }        from './HomeScreen';
import { ProductivityScreen } from './ProductivityScreen';
import { HabitsScreen }       from './HabitsScreen';
import { HealthScreen }       from './HealthScreen';
import { DataScreen }         from './DataScreen';
import { LinksScreen }        from './LinksScreen';
import { NotesScreen }        from './NotesScreen';

type AuthModalTab = 'login' | 'signup';

// Map each tab id to its screen component
const SCREENS: Record<TabId, React.FC> = {
  home:         HomeScreen,
  productivity: ProductivityScreen,
  habits:       HabitsScreen,
  health:       HealthScreen,
  data:         DataScreen,
  links:        LinksScreen,
  notes:        NotesScreen,
};

export function Dashboard() {
  const { user, loading, signOut } = useAuth();
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab]   = useState<TabId>('home');
  const [modalVisible, setModalVisible] = useState(false);
  const [modalTab, setModalTab]     = useState<AuthModalTab>('login');

  const openModal = (tab: AuthModalTab) => {
    setModalTab(tab);
    setModalVisible(true);
  };

  if (loading) {
    return <View style={styles.root} />;
  }

  const ActiveScreen = SCREENS[activeTab];

  return (
    <View style={styles.root}>

      {/* ── App Header ──────────────────────────────────────── */}
      <View style={[styles.header, { paddingTop: insets.top + (Platform.OS === 'web' ? 0 : 8) }]}>
        <Text style={styles.appName}>Lyfe</Text>

        {user ? (
          <View style={styles.headerRight}>
            <Text style={styles.userEmail} numberOfLines={1}>
              {user.email}
            </Text>
            <TouchableOpacity style={styles.outlineBtn} onPress={signOut}>
              <Text style={styles.outlineBtnText}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.headerRight}>
            <TouchableOpacity style={styles.outlineBtn} onPress={() => openModal('login')}>
              <Text style={styles.outlineBtnText}>Log In</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.fillBtn} onPress={() => openModal('signup')}>
              <Text style={styles.fillBtnText}>Sign Up</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* ── Tab bar — only shown when authenticated ──────────── */}
      {user && (
        <TabBar activeTab={activeTab} onChange={setActiveTab} />
      )}

      {/* ── Screen content ───────────────────────────────────── */}
      <View style={styles.body}>
        {user ? (
          activeTab === 'home'
            ? <HomeScreen onNavigate={setActiveTab} />
            : <ActiveScreen />
        ) : null}
      </View>

      {/* ── Auth modal ───────────────────────────────────────── */}
      <AuthModal
        visible={modalVisible}
        initialTab={modalTab}
        onClose={() => setModalVisible(false)}
      />
    </View>
  );
}

// ── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 20,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  appName: {
    fontSize: 22,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.5,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  userEmail: {
    color: '#94a3b8',
    fontSize: 13,
    maxWidth: 160,
  },
  outlineBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  outlineBtnText: {
    color: '#e2e8f0',
    fontSize: 13,
    fontWeight: '600',
  },
  fillBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#6366f1',
  },
  fillBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  body: {
    flex: 1,
  },
});
