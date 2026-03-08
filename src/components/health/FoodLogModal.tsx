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
import { FoodLog } from '../../types';

interface Props {
  visible: boolean;
  current: FoodLog | null;
  onClose: () => void;
  onSave: (foodLog: FoodLog) => Promise<void>;
}

interface DraftFood {
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
}

export function FoodLogModal({ visible, current, onClose, onSave }: Props) {
  const [draft, setDraft] = useState<DraftFood>({ calories: '', protein: '', carbs: '', fat: '' });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible) {
      setDraft({
        calories: current?.calories ? String(current.calories) : '',
        protein: current?.protein ? String(current.protein) : '',
        carbs: current?.carbs ? String(current.carbs) : '',
        fat: current?.fat ? String(current.fat) : '',
      });
      setLoading(false);
    }
  }, [visible, current]);

  const set = (field: keyof DraftFood) => (val: string) => setDraft((d) => ({ ...d, [field]: val }));

  const canSave = parseFloat(draft.calories) > 0 && !loading;

  const handleSave = async () => {
    if (!canSave) return;
    setLoading(true);
    try {
      await onSave({
        calories: parseFloat(draft.calories) || 0,
        protein: parseFloat(draft.protein) || 0,
        carbs: parseFloat(draft.carbs) || 0,
        fat: parseFloat(draft.fat) || 0,
      });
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
            <View style={styles.header}>
              <Text style={styles.title}>Log Nutrition</Text>
              <TouchableOpacity onPress={onClose} hitSlop={12}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <NumberField
                label="Calories (kcal)"
                value={draft.calories}
                onChange={set('calories')}
                placeholder="e.g. 2100"
                autoFocus
              />
              <View style={styles.macroRow}>
                <View style={styles.macroField}>
                  <NumberField
                    label="Protein (g)"
                    value={draft.protein}
                    onChange={set('protein')}
                    placeholder="0"
                  />
                </View>
                <View style={styles.macroField}>
                  <NumberField
                    label="Carbs (g)"
                    value={draft.carbs}
                    onChange={set('carbs')}
                    placeholder="0"
                  />
                </View>
                <View style={styles.macroField}>
                  <NumberField
                    label="Fat (g)"
                    value={draft.fat}
                    onChange={set('fat')}
                    placeholder="0"
                  />
                </View>
              </View>
            </ScrollView>

            <View style={styles.actions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={onClose} disabled={loading}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, !canSave && styles.saveBtnDisabled]}
                onPress={handleSave}
                disabled={!canSave}
              >
                {loading
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={styles.saveBtnText}>Save</Text>
                }
              </TouchableOpacity>
            </View>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

function NumberField({
  label,
  value,
  onChange,
  placeholder,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChange}
        keyboardType="decimal-pad"
        placeholder={placeholder}
        placeholderTextColor="#94a3b8"
        autoFocus={autoFocus}
        returnKeyType="next"
      />
    </View>
  );
}

const cardShadow: object =
  Platform.OS === 'web'
    ? { boxShadow: '0 8px 24px rgba(0,0,0,0.15)' }
    : { shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.15, shadowRadius: 24, elevation: 8 };

const INDIGO = '#6366f1';
const SLATE_900 = '#0f172a';
const SLATE_500 = '#64748b';
const SLATE_200 = '#e2e8f0';
const SLATE_50 = '#f8fafc';

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center' },
  kvWrapper: { width: '100%', alignItems: 'center', paddingHorizontal: 20 },
  card: { width: '100%', maxWidth: 420, backgroundColor: '#fff', borderRadius: 20, padding: 24 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  title: { fontSize: 20, fontWeight: '700', color: SLATE_900 },
  fieldGroup: { marginBottom: 12 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: SLATE_500, marginBottom: 6 },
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
  macroRow: { flexDirection: 'row', gap: 8 },
  macroField: { flex: 1 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  cancelBtn: { flex: 1, paddingVertical: 13, borderRadius: 10, borderWidth: 1.5, borderColor: SLATE_200, alignItems: 'center' },
  cancelText: { fontSize: 15, fontWeight: '600', color: SLATE_500 },
  saveBtn: { flex: 2, paddingVertical: 13, borderRadius: 10, backgroundColor: INDIGO, alignItems: 'center', justifyContent: 'center' },
  saveBtnDisabled: { opacity: 0.45 },
  saveBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
