import React from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { WorkLink } from '../../types';
import { getTileColor } from './tileColors';

interface Props {
  visible: boolean;
  folder: WorkLink | null;
  children: WorkLink[];
  editMode: boolean;
  onToggleEditMode: () => void;
  onClose: () => void;
  onAddChild: () => void;
  onEditChild: (link: WorkLink) => void;
  onDeleteChild: (linkId: string) => void;
  onOpenLink: (url: string) => void;
}

export function FolderModal({
  visible,
  folder,
  children,
  editMode,
  onToggleEditMode,
  onClose,
  onAddChild,
  onEditChild,
  onDeleteChild,
  onOpenLink,
}: Props) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const PADDING = 16;
  const GAP = 10;
  const FOLDER_COLS = Platform.OS === 'web' ? 5 : 3; // web only — for modalWidth

  // Match LinksScreen tile size on both platforms (COLS=12 web, COLS=6 iOS)
  const tileSize =
    Platform.OS === 'web'
      ? Math.floor((screenWidth - 56 - GAP * 11) / 12)
      : Math.floor((screenWidth - 56 - GAP * 5) / 6);

  // On web: size the modal to fit exactly FOLDER_COLS tiles + padding
  const modalWidth =
    Platform.OS === 'web'
      ? FOLDER_COLS * tileSize + (FOLDER_COLS - 1) * GAP + 2 * PADDING
      : undefined;

  // Scrollable tile area height: sheet max minus drag handle (~20) and header (~56)
  const scrollMaxHeight = screenHeight * 0.55 - 80;

  if (!folder) return null;

  const { bg: folderBg, fg: folderFg } = getTileColor(folder.title);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={[styles.overlay, Platform.OS === 'web' && styles.overlayCenter]}>
        <Pressable style={styles.backdrop} onPress={onClose} />

        <View style={[
          styles.sheet,
          Platform.OS === 'web'
            ? { width: modalWidth, maxHeight: screenHeight * 0.8, borderRadius: 24 }
            : { maxHeight: screenHeight * 0.55 },
        ]}>
          <View style={styles.dragHandle} />

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={[styles.folderIcon, { backgroundColor: folderBg }]}>
                {folder.icon ? (
                  <Text style={styles.folderIconText}>{folder.icon}</Text>
                ) : (
                  <Ionicons name="folder-open-outline" size={18} color={folderFg} />
                )}
              </View>
              <Text style={styles.headerTitle} numberOfLines={1}>{folder.title}</Text>
            </View>
            <View style={styles.headerRight}>
              <TouchableOpacity
                style={[styles.editToggle, editMode && styles.editToggleActive]}
                onPress={onToggleEditMode}
                hitSlop={8}
              >
                <Text style={[styles.editToggleText, editMode && styles.editToggleTextActive]}>
                  {editMode ? 'Done' : 'Edit'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} hitSlop={12} style={{ marginLeft: 8 }}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Tile grid */}
          <ScrollView
            style={{ maxHeight: scrollMaxHeight }}
            contentContainerStyle={styles.grid}
            showsVerticalScrollIndicator={false}
          >
            {children.map((child) => {
              const { bg, fg } = getTileColor(child.title);
              const iconDisplay = child.icon?.trim() || child.title[0]?.toUpperCase() || '?';
              return (
                <View key={child.id} style={{ width: tileSize, marginBottom: GAP }}>
                  <TouchableOpacity
                    style={[tile.box, { width: tileSize, height: tileSize, backgroundColor: bg }]}
                    onPress={() => editMode ? onEditChild(child) : onOpenLink(child.url)}
                    activeOpacity={0.75}
                  >
                    <Text style={[tile.icon, { color: fg, fontSize: tileSize * 0.35 }]}>
                      {iconDisplay}
                    </Text>
                    {editMode && (
                      <TouchableOpacity
                        style={tile.deleteBadge}
                        onPress={() => onDeleteChild(child.id)}
                        hitSlop={4}
                      >
                        <Ionicons name="close-circle" size={20} color="#ef4444" />
                      </TouchableOpacity>
                    )}
                  </TouchableOpacity>
                  <Text style={[tile.label, { width: tileSize }]} numberOfLines={1}>
                    {child.title}
                  </Text>
                </View>
              );
            })}

            {/* Add tile */}
            <View style={{ width: tileSize, marginBottom: GAP }}>
              <TouchableOpacity
                style={[tile.box, tile.addBox, { width: tileSize, height: tileSize }]}
                onPress={onAddChild}
                activeOpacity={0.75}
              >
                <Ionicons name="add" size={tileSize * 0.35} color="#6366f1" />
              </TouchableOpacity>
              <Text style={[tile.label, tile.addLabel, { width: tileSize }]}>Add Link</Text>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const SLATE_900 = '#0f172a';
const SLATE_500 = '#64748b';
const SLATE_200 = '#e2e8f0';

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  overlayCenter: { justifyContent: 'center', alignItems: 'center' },
  backdrop: { ...StyleSheet.absoluteFillObject },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    elevation: 20,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.15, shadowRadius: 20 },
      default: {},
    }),
  },
  dragHandle: { width: 36, height: 4, backgroundColor: SLATE_200, borderRadius: 2, alignSelf: 'center', marginTop: 12, marginBottom: 4 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: SLATE_200,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  folderIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  folderIconText: { fontSize: 18 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: SLATE_900, flex: 1 },
  headerRight: { flexDirection: 'row', alignItems: 'center' },
  editToggle: {
    paddingHorizontal: 12, paddingVertical: 5, borderRadius: 8,
    borderWidth: 1.5, borderColor: SLATE_200,
  },
  editToggleActive: { backgroundColor: '#6366f1', borderColor: '#6366f1' },
  editToggleText: { fontSize: 13, fontWeight: '600', color: SLATE_500 },
  editToggleTextActive: { color: '#fff' },
  grid: {
    flexDirection: 'row', flexWrap: 'wrap',
    padding: 16, gap: 10,
    paddingBottom: Platform.OS === 'ios' ? 36 : 20,
  },
});

export const tile = StyleSheet.create({
  box: {
    borderRadius: 14, alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  icon: { textAlign: 'center' },
  label: {
    marginTop: 6, fontSize: 11, fontWeight: '600', color: SLATE_900,
    textAlign: 'center', paddingHorizontal: 2,
  },
  addBox: {
    backgroundColor: '#f5f3ff',
    borderWidth: 2, borderStyle: 'dashed', borderColor: '#6366f1',
  },
  addLabel: { color: '#6366f1' },
  deleteBadge: {
    position: 'absolute', top: 4, right: 4,
    backgroundColor: '#fff', borderRadius: 10,
  },
});
