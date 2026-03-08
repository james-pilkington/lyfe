import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { WorkLink, LinkSection } from '../../types';

interface Props {
  visible: boolean;
  editLink?: WorkLink | null;
  /** parentId to assign when creating a new child inside a folder */
  folderId?: string | null;
  /** Initial sectionId for new root-level links */
  sectionId?: string | null;
  /** Available sections for the section picker */
  sections?: LinkSection[];
  /** Show the "is folder" toggle — only for root-level additions */
  allowFolder?: boolean;
  onClose: () => void;
  onSave: (link: Omit<WorkLink, 'id'>) => Promise<void>;
  onUpdate?: (linkId: string, updates: Partial<Omit<WorkLink, 'id'>>) => Promise<void>;
  onDelete?: (linkId: string) => void;
}

export function LinkModal({
  visible,
  editLink,
  folderId = null,
  sectionId = null,
  sections,
  allowFolder = false,
  onClose,
  onSave,
  onUpdate,
  onDelete,
}: Props) {
  const { height: screenHeight } = useWindowDimensions();
  const isEditMode = !!editLink;

  const [title, setTitle]           = useState('');
  const [url, setUrl]               = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags]             = useState('');
  const [icon, setIcon]             = useState('');
  const [isFolder, setIsFolder]     = useState(false);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [loading, setLoading]       = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (editLink) {
      setTitle(editLink.title);
      setUrl(editLink.url);
      setDescription(editLink.description);
      setTags(editLink.tags.join(', '));
      setIcon(editLink.icon);
      setIsFolder(editLink.isFolder ?? false);
      setSelectedSectionId(editLink.sectionId ?? null);
    } else {
      setTitle('');
      setUrl('');
      setDescription('');
      setTags('');
      setIcon('');
      setIsFolder(false);
      setSelectedSectionId(sectionId ?? null);
    }
    setLoading(false);
  }, [visible, editLink]);

  const canSave = title.trim().length > 0 && (isFolder || url.trim().length > 0) && !loading;

  const handleSave = async () => {
    if (!canSave) return;
    setLoading(true);
    try {
      const payload: Omit<WorkLink, 'id'> = {
        title: title.trim(),
        url: isFolder ? '' : url.trim(),
        description: description.trim(),
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
        icon: icon.trim(),
        parentId: folderId,
        ...(isFolder ? { isFolder: true } : {}),
        ...(!folderId ? { sectionId: selectedSectionId } : {}),
      };
      if (isEditMode && onUpdate) {
        await onUpdate(editLink!.id, payload);
      } else {
        await onSave(payload);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = () => {
    if (!editLink || !onDelete) return;
    Alert.alert('Delete', `Remove "${editLink.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => onDelete(editLink.id) },
    ]);
  };

  const typeLabel = isFolder ? 'Folder' : 'Link';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.kvWrapper}
        >
          <View style={[styles.sheet, { height: screenHeight * 0.85 }]}>
            <View style={styles.dragHandle} />
            <View style={styles.header}>
              <Text style={styles.headerTitle}>
                {isEditMode ? `Edit ${typeLabel}` : `New ${typeLabel}`}
              </Text>
              <TouchableOpacity onPress={onClose} hitSlop={12}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* Folder toggle — only for root-level new items */}
              {allowFolder && !isEditMode && (
                <View style={styles.toggleRow}>
                  <View style={styles.toggleLeft}>
                    <Ionicons name="folder-outline" size={18} color="#6366f1" />
                    <Text style={styles.toggleLabel}>Make this a folder</Text>
                  </View>
                  <Switch
                    value={isFolder}
                    onValueChange={setIsFolder}
                    trackColor={{ true: '#6366f1' }}
                    thumbColor="#fff"
                  />
                </View>
              )}

              <Text style={styles.label}>Title *</Text>
              <TextInput
                style={styles.input}
                value={title}
                onChangeText={setTitle}
                placeholder={isFolder ? 'e.g. Work, Personal…' : 'e.g. Google, Notion…'}
                placeholderTextColor="#94a3b8"
                returnKeyType="next"
                editable={!loading}
              />

              {!isFolder && (
                <>
                  <Text style={[styles.label, { marginTop: 14 }]}>URL *</Text>
                  <TextInput
                    style={styles.input}
                    value={url}
                    onChangeText={setUrl}
                    placeholder="https://…"
                    placeholderTextColor="#94a3b8"
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    returnKeyType="next"
                    editable={!loading}
                  />
                </>
              )}

              <Text style={[styles.label, { marginTop: 14 }]}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={description}
                onChangeText={setDescription}
                placeholder="Optional note…"
                placeholderTextColor="#94a3b8"
                multiline
                numberOfLines={2}
                blurOnSubmit
                editable={!loading}
              />

              <Text style={[styles.label, { marginTop: 14 }]}>Tags</Text>
              <TextInput
                style={styles.input}
                value={tags}
                onChangeText={setTags}
                placeholder="work, tools, design…"
                placeholderTextColor="#94a3b8"
                autoCapitalize="none"
                returnKeyType="next"
                editable={!loading}
              />

              <Text style={[styles.label, { marginTop: 14 }]}>Icon (emoji)</Text>
              <TextInput
                style={[styles.input, styles.emojiInput]}
                value={icon}
                onChangeText={(v) => setIcon(v.slice(0, 2))}
                placeholder="🌐"
                placeholderTextColor="#94a3b8"
                returnKeyType="done"
                editable={!loading}
              />

              {/* Section picker — only for root links with available sections */}
              {!folderId && sections && sections.length > 0 && (
                <>
                  <Text style={[styles.label, { marginTop: 14 }]}>Section</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                  >
                    <View style={styles.chipRow}>
                      <TouchableOpacity
                        style={[styles.chip, !selectedSectionId && styles.chipActive]}
                        onPress={() => setSelectedSectionId(null)}
                        disabled={loading}
                      >
                        <Text style={[styles.chipText, !selectedSectionId && styles.chipTextActive]}>
                          None
                        </Text>
                      </TouchableOpacity>
                      {sections.map((s) => (
                        <TouchableOpacity
                          key={s.id}
                          style={[styles.chip, selectedSectionId === s.id && styles.chipActive]}
                          onPress={() => setSelectedSectionId(s.id)}
                          disabled={loading}
                        >
                          <Text style={[styles.chipText, selectedSectionId === s.id && styles.chipTextActive]}>
                            {s.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </ScrollView>
                </>
              )}
            </ScrollView>

            <View style={styles.actions}>
              {isEditMode && onDelete && (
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
                {loading
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={styles.saveBtnText}>{isEditMode ? 'Save' : 'Add'}</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const INDIGO   = '#6366f1';
const SLATE_900 = '#0f172a';
const SLATE_500 = '#64748b';
const SLATE_200 = '#e2e8f0';
const SLATE_50  = '#f8fafc';

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  kvWrapper: { width: '100%' },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    elevation: 16,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.12, shadowRadius: 16 },
      default: {},
    }),
  },
  dragHandle: { width: 36, height: 4, backgroundColor: SLATE_200, borderRadius: 2, alignSelf: 'center', marginTop: 12, marginBottom: 4 },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: SLATE_200,
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: SLATE_900 },
  scroll: { flex: 1 },
  scrollContent: { padding: 20, paddingBottom: 8 },
  toggleRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#f5f3ff', borderRadius: 10, padding: 14, marginBottom: 16,
  },
  toggleLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  toggleLabel: { fontSize: 14, fontWeight: '600', color: INDIGO },
  label: { fontSize: 13, fontWeight: '600', color: SLATE_500, marginBottom: 6 },
  input: {
    borderWidth: 1.5, borderColor: SLATE_200, borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15, color: SLATE_900, backgroundColor: SLATE_50,
  },
  textArea: { minHeight: 60, textAlignVertical: 'top' },
  emojiInput: { fontSize: 22, textAlign: 'center', maxWidth: 70 },
  chipRow: { flexDirection: 'row', gap: 8, paddingVertical: 4 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 7,
    borderRadius: 20, borderWidth: 1.5, borderColor: SLATE_200, backgroundColor: SLATE_50,
  },
  chipActive: { backgroundColor: INDIGO, borderColor: INDIGO },
  chipText: { fontSize: 13, fontWeight: '600', color: SLATE_500 },
  chipTextActive: { color: '#fff' },
  actions: {
    flexDirection: 'row', gap: 8,
    padding: 16, paddingBottom: Platform.OS === 'ios' ? 32 : 16,
    borderTopWidth: 1, borderTopColor: SLATE_200,
  },
  deleteBtn: {
    width: 46, height: 46, borderRadius: 10,
    borderWidth: 1.5, borderColor: '#fee2e2',
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff8f8',
  },
  cancelBtn: { flex: 1, paddingVertical: 13, borderRadius: 10, borderWidth: 1.5, borderColor: SLATE_200, alignItems: 'center' },
  cancelText: { fontSize: 15, fontWeight: '600', color: SLATE_500 },
  saveBtn: { flex: 2, paddingVertical: 13, borderRadius: 10, backgroundColor: INDIGO, alignItems: 'center', justifyContent: 'center' },
  saveBtnDisabled: { opacity: 0.45 },
  saveBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
