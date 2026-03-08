import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export type TabId = 'home' | 'productivity' | 'habits' | 'health' | 'data' | 'links' | 'notes';

interface TabConfig {
  id: TabId;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  iconOutline: React.ComponentProps<typeof Ionicons>['name'];
}

const TABS: TabConfig[] = [
  { id: 'home',         label: 'Home',         icon: 'home',                      iconOutline: 'home-outline' },
  { id: 'productivity', label: 'Productivity',  icon: 'timer',                     iconOutline: 'timer-outline' },
  { id: 'habits',       label: 'Habits',        icon: 'checkmark-done-circle',     iconOutline: 'checkmark-done-circle-outline' },
  { id: 'health',       label: 'Health',        icon: 'heart',                     iconOutline: 'heart-outline' },
  { id: 'data',         label: 'Data',          icon: 'stats-chart',               iconOutline: 'stats-chart-outline' },
  { id: 'links',        label: 'Links',         icon: 'apps',                      iconOutline: 'apps-outline' },
  { id: 'notes',        label: 'Notes',         icon: 'document-text',             iconOutline: 'document-text-outline' },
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
              <Ionicons
                name={isActive ? tab.icon : tab.iconOutline}
                size={22}
                color={isActive ? INDIGO : MUTED}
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
