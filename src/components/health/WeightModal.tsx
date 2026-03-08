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
  currentWeight: number | null;
  onClose: () => void;
  onSave: (weight: number) => Promise<void>;
}

export function WeightModal({ visible, currentWeight, onClose, onSave }: Props) {
  const [value, setValue] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible) {
      setValue(currentWeight && currentWeight > 0 ? String(currentWeight) : '');
      setLoading(false);
    }
  }, [visible, currentWeight]);

  const parsed = parseFloat(value);
  const canSave = !isNaN(parsed) && parsed > 0 && !loading;

  const handleSave = async () => {
    if (!canSave) return;
    setLoading(true);
    try {
      await onSave(parsed);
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
              <Text style={styles.title}>Log Weight</Text>
              <TouchableOpacity onPress={onClose} hitSlop={12}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Weight (lbs)</Text>
            <TextInput
              style={styles.input}
              value={value}
              onChangeText={setValue}
              keyboardType="decimal-pad"
              placeholder="e.g. 175"
              placeholderTextColor="#94a3b8"
              autoFocus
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
