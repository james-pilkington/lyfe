import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { EXERCISE_CATALOGUE, EXERCISE_TO_MUSCLE } from '../../data/exerciseCatalogue';

export interface LastUsed { weight: number; reps: number; }

interface Props {
  visible: boolean;
  /** Map of exercise name → most recent logged weight & reps */
  historyMap: Record<string, LastUsed>;
  onSelect: (exerciseName: string, muscleGroup: string) => void;
  onClose: () => void;
}

export function ExercisePicker({ visible, historyMap, onSelect, onClose }: Props) {
  const { height: screenHeight } = useWindowDimensions();
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (visible) setSearch('');
  }, [visible]);

  const filteredGroups = useMemo(() => {
    if (!search.trim()) return EXERCISE_CATALOGUE;
    const q = search.toLowerCase();
    const result: Record<string, string[]> = {};
    Object.entries(EXERCISE_CATALOGUE).forEach(([group, names]) => {
      const matched = names.filter(
        (n) => n.toLowerCase().includes(q) || group.toLowerCase().includes(q),
      );
      if (matched.length > 0) result[group] = matched;
    });
    return result;
  }, [search]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.backdropTouch} onPress={onClose} activeOpacity={1} />

        <View style={[styles.sheet, { height: screenHeight * 0.85 }]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.dragHandle} />
            <View style={styles.headerRow}>
              <Text style={styles.title}>Select Exercise</Text>
              <TouchableOpacity onPress={onClose} hitSlop={12}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.searchInput}
              value={search}
              onChangeText={setSearch}
              placeholder="Search exercises…"
              placeholderTextColor="#94a3b8"
              returnKeyType="search"
              clearButtonMode="while-editing"
            />
          </View>

          {/* Exercise list */}
          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {Object.keys(filteredGroups).length === 0 ? (
              <Text style={styles.noResults}>No exercises match "{search}"</Text>
            ) : (
              Object.entries(filteredGroups).map(([group, names]) => (
                <View key={group}>
                  <Text style={styles.groupHeader}>{group}</Text>
                  {names.map((name) => {
                    const last = historyMap[name];
                    return (
                      <TouchableOpacity
                        key={name}
                        style={styles.exerciseRow}
                        onPress={() => onSelect(name, EXERCISE_TO_MUSCLE[name] ?? group)}
                        activeOpacity={0.6}
                      >
                        <Text style={styles.exerciseName}>{name}</Text>
                        {last ? (
                          <Text style={styles.lastUsed}>Last: {last.weight} lbs × {last.reps}</Text>
                        ) : (
                          <Text style={styles.noHistory}>No history</Text>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const SLATE_900 = '#0f172a';
const SLATE_500 = '#64748b';
const SLATE_400 = '#94a3b8';
const SLATE_200 = '#e2e8f0';
const INDIGO = '#6366f1';

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  backdropTouch: { ...StyleSheet.absoluteFillObject },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.12, shadowRadius: 16 },
      default: {},
    }),
    elevation: 16,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: SLATE_200,
  },
  dragHandle: {
    width: 36, height: 4,
    backgroundColor: SLATE_200,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: { fontSize: 18, fontWeight: '700', color: SLATE_900 },
  searchInput: {
    height: 42,
    borderWidth: 1.5,
    borderColor: SLATE_200,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
    color: SLATE_900,
    backgroundColor: '#f8fafc',
  },
  list: { flex: 1 },
  listContent: { paddingBottom: 32 },
  groupHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: INDIGO,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 4,
    backgroundColor: '#f8fafc',
  },
  exerciseRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  exerciseName: { fontSize: 15, color: SLATE_900, fontWeight: '500', flex: 1 },
  lastUsed: { fontSize: 12, color: INDIGO, fontWeight: '600' },
  noHistory: { fontSize: 12, color: SLATE_400 },
  noResults: {
    textAlign: 'center',
    color: SLATE_500,
    fontSize: 14,
    fontStyle: 'italic',
    padding: 40,
  },
});
