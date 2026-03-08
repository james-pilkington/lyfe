import React, { useEffect, useState } from 'react';
import {
  Alert,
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
import { LinkSection } from '../../types';

interface Props {
  visible: boolean;
  editSection?: LinkSection | null;
  onClose: () => void;
  onSave: (name: string) => Promise<void>;
  onDelete?: (sectionId: string) => void;
}

export function SectionModal({ visible, editSection, onClose, onSave, onDelete }: Props) {
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const isEdit = !!editSection;

  useEffect(() => {
    if (!visible) return;
    setName(editSection?.name ?? '');
    setLoading(false);
  }, [visible, editSection]);

  const canSave = name.trim().length > 0 && !loading;

  const handleSave = async () => {
    if (!canSave) return;
    setLoading(true);
    try {
      await onSave(name.trim());
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = () => {
    if (!editSection || !onDelete) return;
    Alert.alert(
      'Delete Section',
      `Delete "${editSection.name}"? Links in this section will be moved to Unsectioned.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => onDelete(editSection.id) },
      ],
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.card}>
            <Text style={styles.title}>{isEdit ? 'Rename Section' : 'New Section'}</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Section name…"
              placeholderTextColor="#94a3b8"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleSave}
              editable={!loading}
            />
            <View style={styles.actions}>
              {isEdit && onDelete && (
                <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete} disabled={loading}>
                  <Ionicons name="trash-outline" size={18} color="#ef4444" />
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.cancelBtn} onPress={onClose} disabled={loading}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, !canSave && styles.saveBtnDisabled]}
                onPress={handleSave}
                disabled={!canSave}
              >
                <Text style={styles.saveBtnText}>{isEdit ? 'Rename' : 'Create'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const INDIGO = '#6366f1';
const SLATE_900 = '#0f172a';
const SLATE_500 = '#64748b';
const SLATE_200 = '#e2e8f0';

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    gap: 14,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12 },
      default: { elevation: 12 },
    }),
  },
  title: { fontSize: 17, fontWeight: '700', color: SLATE_900 },
  input: {
    borderWidth: 1.5, borderColor: SLATE_200, borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15, color: SLATE_900, backgroundColor: '#f8fafc',
  },
  actions: { flexDirection: 'row', gap: 8 },
  deleteBtn: {
    width: 46, height: 46, borderRadius: 10,
    borderWidth: 1.5, borderColor: '#fee2e2',
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff8f8',
  },
  cancelBtn: {
    flex: 1, paddingVertical: 13, borderRadius: 10,
    borderWidth: 1.5, borderColor: SLATE_200, alignItems: 'center',
  },
  cancelText: { fontSize: 15, fontWeight: '600', color: SLATE_500 },
  saveBtn: {
    flex: 2, paddingVertical: 13, borderRadius: 10,
    backgroundColor: INDIGO, alignItems: 'center',
  },
  saveBtnDisabled: { opacity: 0.45 },
  saveBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
