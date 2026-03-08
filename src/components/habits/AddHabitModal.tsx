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
import { Ionicons } from '@expo/vector-icons';

interface Props {
  visible: boolean;
  onClose: () => void;
  onAdd: (
    name: string,
    type: 'boolean' | 'linked_workout',
    linkedWorkoutType?: string,
  ) => Promise<void>;
}

export function AddHabitModal({ visible, onClose, onAdd }: Props) {
  const [name, setName] = useState('');
  const [type, setType] = useState<'boolean' | 'linked_workout'>('boolean');
  const [workoutType, setWorkoutType] = useState<'strength' | 'cardio'>('strength');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible) {
      setName('');
      setType('boolean');
      setWorkoutType('strength');
      setLoading(false);
    }
  }, [visible]);

  const canAdd = name.trim().length > 0 && !loading;

  const handleAdd = async () => {
    if (!canAdd) return;
    setLoading(true);
    try {
      await onAdd(
        name.trim(),
        type,
        type === 'linked_workout' ? workoutType : undefined,
      );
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
      <Pressable style={styles.backdrop} onPress={onClose}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.kvWrapper}
        >
          <Pressable style={[styles.card, cardShadow]} onPress={(e) => e.stopPropagation()}>

            {/* ── Header ────────────────────────────────────── */}
            <View style={styles.header}>
              <Text style={styles.title}>New Habit</Text>
              <TouchableOpacity onPress={onClose} hitSlop={12}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>

            {/* ── Name ──────────────────────────────────────── */}
            <Text style={styles.fieldLabel}>Name</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="e.g. Daily meditation"
              placeholderTextColor="#94a3b8"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleAdd}
              editable={!loading}
            />

            {/* ── Tracking type ──────────────────────────────── */}
            <Text style={styles.fieldLabel}>Tracking type</Text>
            <View style={styles.segmentRow}>
              <SegmentButton
                label="Simple"
                iconName="checkmark-circle-outline"
                active={type === 'boolean'}
                onPress={() => setType('boolean')}
              />
              <SegmentButton
                label="Workout Linked"
                iconName="flash-outline"
                active={type === 'linked_workout'}
                onPress={() => setType('linked_workout')}
              />
            </View>

            {/* ── Workout type (linked only) ─────────────────── */}
            {type === 'linked_workout' && (
              <>
                <Text style={styles.fieldLabel}>Workout type</Text>
                <View style={styles.segmentRow}>
                  <SegmentButton
                    label="Strength"
                    iconName="barbell-outline"
                    active={workoutType === 'strength'}
                    onPress={() => setWorkoutType('strength')}
                  />
                  <SegmentButton
                    label="Cardio"
                    iconName="bicycle-outline"
                    active={workoutType === 'cardio'}
                    onPress={() => setWorkoutType('cardio')}
                  />
                </View>
                <Text style={styles.hint}>
                  Completes automatically when you log a matching workout.
                </Text>
              </>
            )}

            {/* ── Actions ───────────────────────────────────── */}
            <View style={styles.actions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={onClose} disabled={loading}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.addBtn, !canAdd && styles.addBtnDisabled]}
                onPress={handleAdd}
                disabled={!canAdd}
              >
                {loading
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={styles.addBtnText}>Add Habit</Text>
                }
              </TouchableOpacity>
            </View>

          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

// ── Segment button ────────────────────────────────────────────────────────────

interface SegmentButtonProps {
  label: string;
  iconName: React.ComponentProps<typeof Ionicons>['name'];
  active: boolean;
  onPress: () => void;
}

function SegmentButton({ label, iconName, active, onPress }: SegmentButtonProps) {
  return (
    <TouchableOpacity
      style={[styles.segBtn, active && styles.segBtnActive]}
      onPress={onPress}
    >
      <Ionicons name={iconName} size={16} color={active ? '#fff' : '#64748b'} />
      <Text style={[styles.segBtnText, active && styles.segBtnTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

// ── Shadow ────────────────────────────────────────────────────────────────────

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

// ── Styles ────────────────────────────────────────────────────────────────────

const INDIGO = '#6366f1';
const SLATE_900 = '#0f172a';
const SLATE_500 = '#64748b';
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: SLATE_900,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: SLATE_500,
    marginBottom: 6,
    marginTop: 14,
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
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: SLATE_200,
    backgroundColor: SLATE_50,
  },
  segBtnActive: {
    backgroundColor: INDIGO,
    borderColor: INDIGO,
  },
  segBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: SLATE_500,
  },
  segBtnTextActive: {
    color: '#fff',
  },
  hint: {
    fontSize: 12,
    color: SLATE_500,
    marginTop: 8,
    fontStyle: 'italic',
    lineHeight: 17,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 22,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: SLATE_200,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: SLATE_500,
  },
  addBtn: {
    flex: 2,
    paddingVertical: 13,
    borderRadius: 10,
    backgroundColor: INDIGO,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnDisabled: {
    opacity: 0.45,
  },
  addBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
});
