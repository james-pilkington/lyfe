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
  currentSteps: number | null;
  currentActiveCalories: number | null;
  onClose: () => void;
  onSave: (steps: number, activeCalories: number) => Promise<void>;
}

export function StepsModal({ visible, currentSteps, currentActiveCalories, onClose, onSave }: Props) {
  const [steps, setSteps] = useState('');
  const [calories, setCalories] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible) {
      setSteps(currentSteps && currentSteps > 0 ? String(currentSteps) : '');
      setCalories(currentActiveCalories && currentActiveCalories > 0 ? String(currentActiveCalories) : '');
      setLoading(false);
    }
  }, [visible, currentSteps, currentActiveCalories]);

  const parsedSteps = parseInt(steps, 10);
  const parsedCalories = parseInt(calories, 10);
  const canSave = !isNaN(parsedSteps) && parsedSteps >= 0 && !loading;

  const handleSave = async () => {
    if (!canSave) return;
    setLoading(true);
    try {
      await onSave(parsedSteps, !isNaN(parsedCalories) && parsedCalories >= 0 ? parsedCalories : 0);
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
              <Text style={styles.title}>Log Activity</Text>
              <TouchableOpacity onPress={onClose} hitSlop={12}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Steps</Text>
            <TextInput
              style={styles.input}
              value={steps}
              onChangeText={setSteps}
              keyboardType="number-pad"
              placeholder="e.g. 8500"
              placeholderTextColor="#94a3b8"
              autoFocus
              returnKeyType="next"
              editable={!loading}
            />

            <Text style={[styles.fieldLabel, { marginTop: 14 }]}>Active Calories (kcal)</Text>
            <TextInput
              style={styles.input}
              value={calories}
              onChangeText={setCalories}
              keyboardType="number-pad"
              placeholder="e.g. 420"
              placeholderTextColor="#94a3b8"
              returnKeyType="done"
              onSubmitEditing={handleSave}
              editable={!loading}
            />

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
  card: { width: '100%', maxWidth: 380, backgroundColor: '#fff', borderRadius: 20, padding: 24 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  title: { fontSize: 20, fontWeight: '700', color: SLATE_900 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: SLATE_500, marginBottom: 6 },
  input: {
    height: 52,
    borderWidth: 1.5,
    borderColor: SLATE_200,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 18,
    color: SLATE_900,
    backgroundColor: SLATE_50,
  },
  actions: { flexDirection: 'row', gap: 10, marginTop: 20 },
  cancelBtn: { flex: 1, paddingVertical: 13, borderRadius: 10, borderWidth: 1.5, borderColor: SLATE_200, alignItems: 'center' },
  cancelText: { fontSize: 15, fontWeight: '600', color: SLATE_500 },
  saveBtn: { flex: 2, paddingVertical: 13, borderRadius: 10, backgroundColor: INDIGO, alignItems: 'center', justifyContent: 'center' },
  saveBtnDisabled: { opacity: 0.45 },
  saveBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
