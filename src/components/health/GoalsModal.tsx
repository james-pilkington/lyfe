import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export interface Goals {
  targetWeight?: number;
  stepsGoal?: number;
  activeCaloriesGoal?: number;
}

interface Props {
  visible: boolean;
  current: Goals;
  onClose: () => void;
  onSave: (goals: Goals) => Promise<void>;
}

interface GoalField {
  key: keyof Goals;
  label: string;
  unit: string;
  placeholder: string;
  icon: string;
  iconColor: string;
  iconBg: string;
}

const GOAL_FIELDS: GoalField[] = [
  { key: 'targetWeight',       label: 'Weight Goal',         unit: 'lbs',  placeholder: 'e.g. 160',    icon: 'scale-outline',    iconColor: '#3b82f6', iconBg: '#dbeafe' },
  { key: 'stepsGoal',          label: 'Daily Steps Goal',    unit: 'steps',placeholder: 'e.g. 10000',  icon: 'walk-outline',     iconColor: '#10b981', iconBg: '#dcfce7' },
  { key: 'activeCaloriesGoal', label: 'Active Calories Goal',unit: 'kcal', placeholder: 'e.g. 600',    icon: 'flame-outline',    iconColor: '#f59e0b', iconBg: '#fef3c7' },
];

export function GoalsModal({ visible, current, onClose, onSave }: Props) {
  const [values, setValues] = useState<Record<keyof Goals, string>>({
    targetWeight: '',
    stepsGoal: '',
    activeCaloriesGoal: '',
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible) {
      setValues({
        targetWeight:       current.targetWeight       ? String(current.targetWeight)       : '',
        stepsGoal:          current.stepsGoal          ? String(current.stepsGoal)          : '',
        activeCaloriesGoal: current.activeCaloriesGoal ? String(current.activeCaloriesGoal) : '',
      });
      setLoading(false);
    }
  }, [visible, current]);

  const setField = (key: keyof Goals, val: string) =>
    setValues((v) => ({ ...v, [key]: val }));

  const handleSave = async () => {
    setLoading(true);
    try {
      const goals: Goals = {};
      for (const f of GOAL_FIELDS) {
        const n = parseFloat(values[f.key]);
        if (!isNaN(n) && n > 0) goals[f.key] = n;
      }
      await onSave(goals);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.kvWrapper}
        >
          <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
            {/* Header */}
            <View style={styles.dragHandle} />
            <View style={styles.header}>
              <Text style={styles.title}>Edit Goals</Text>
              <TouchableOpacity onPress={onClose} hitSlop={12}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {GOAL_FIELDS.map((f) => (
                <View key={f.key} style={styles.fieldBlock}>
                  <View style={styles.fieldLabelRow}>
                    <View style={[styles.iconCircle, { backgroundColor: f.iconBg }]}>
                      <Ionicons name={f.icon as any} size={16} color={f.iconColor} />
                    </View>
                    <Text style={styles.fieldLabel}>{f.label}</Text>
                    <Text style={styles.unitHint}>{f.unit}</Text>
                  </View>
                  <TextInput
                    style={styles.input}
                    value={values[f.key]}
                    onChangeText={(v) => setField(f.key, v)}
                    keyboardType="decimal-pad"
                    placeholder={f.placeholder}
                    placeholderTextColor="#94a3b8"
                    editable={!loading}
                  />
                </View>
              ))}
            </ScrollView>

            <View style={styles.actions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={onClose} disabled={loading}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, loading && styles.saveBtnDisabled]}
                onPress={handleSave}
                disabled={loading}
              >
                {loading
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={styles.saveBtnText}>Save Goals</Text>
                }
              </TouchableOpacity>
            </View>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

const INDIGO = '#6366f1';
const SLATE_900 = '#0f172a';
const SLATE_500 = '#64748b';
const SLATE_200 = '#e2e8f0';
const SLATE_50 = '#f8fafc';

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  kvWrapper: { width: '100%' },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 36,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.12, shadowRadius: 16 },
      default: {},
    }),
    elevation: 16,
  },
  dragHandle: {
    width: 36, height: 4,
    backgroundColor: SLATE_200,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: { fontSize: 20, fontWeight: '700', color: SLATE_900 },
  fieldBlock: { marginBottom: 16 },
  fieldLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  iconCircle: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  fieldLabel: { fontSize: 14, fontWeight: '600', color: SLATE_900, flex: 1 },
  unitHint: { fontSize: 12, color: SLATE_500 },
  input: {
    height: 48,
    borderWidth: 1.5,
    borderColor: SLATE_200,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 16,
    color: SLATE_900,
    backgroundColor: SLATE_50,
  },
  actions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  cancelBtn: { flex: 1, paddingVertical: 13, borderRadius: 10, borderWidth: 1.5, borderColor: SLATE_200, alignItems: 'center' },
  cancelText: { fontSize: 15, fontWeight: '600', color: SLATE_500 },
  saveBtn: { flex: 2, paddingVertical: 13, borderRadius: 10, backgroundColor: INDIGO, alignItems: 'center', justifyContent: 'center' },
  saveBtnDisabled: { opacity: 0.45 },
  saveBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
