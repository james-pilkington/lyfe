import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Home, Timer, CheckCircle2, Heart, BarChart2, Grid, FileText, LucideIcon } from 'lucide-react-native';

export type TabId = 'home' | 'productivity' | 'habits' | 'health' | 'data' | 'links' | 'notes';

interface TabConfig {
  id: TabId;
  label: string;
  Icon: LucideIcon;
}

const TABS: TabConfig[] = [
  { id: 'home',         label: 'Home',         Icon: Home         },
  { id: 'productivity', label: 'Productivity',  Icon: Timer        },
  { id: 'habits',       label: 'Habits',        Icon: CheckCircle2 },
  { id: 'health',       label: 'Health',        Icon: Heart        },
  { id: 'data',         label: 'Data',          Icon: BarChart2    },
  { id: 'links',        label: 'Links',         Icon: Grid         },
  { id: 'notes',        label: 'Notes',         Icon: FileText     },
];

// Minimum width that comfortably fits any label. On wide screens (tablet/web)
// the tab width grows so all 6 tabs always fill the full bar width.
const TAB_MIN_WIDTH = 68;

interface Props {
  activeTab: TabId;
  onChange: (tab: TabId) => void;
}

export function TabBar({ activeTab, onChange }: Props) {
  const { width: screenWidth } = useWindowDimensions();
  const tabWidth = Math.max(TAB_MIN_WIDTH, screenWidth / TABS.length);

  return (
    <View style={styles.wrapper}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        bounces={false}
        contentContainerStyle={styles.content}
      >
        {TABS.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <TouchableOpacity
              key={tab.id}
              style={[styles.tab, { width: tabWidth }]}
              onPress={() => onChange(tab.id)}
              activeOpacity={0.7}
            >
              <tab.Icon
                size={22}
                color={isActive ? INDIGO : MUTED}
                strokeWidth={isActive ? 2.5 : 1.75}
              />
              <Text
                style={[styles.label, isActive && styles.labelActive]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>

              {/* Active underline indicator */}
              {isActive && <View style={styles.indicator} />}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const INDIGO = '#6366f1';
const MUTED  = '#94a3b8';

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  content: {
    flexDirection: 'row',
  },
  tab: {
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  label: {
    fontSize: 10,
    fontWeight: '500',
    color: MUTED,
    textAlign: 'center',
  },
  labelActive: {
    color: INDIGO,
    fontWeight: '700',
  },
  indicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: INDIGO,
    borderRadius: 1,
  },
});
