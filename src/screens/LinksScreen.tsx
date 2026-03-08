import React, { useMemo, useState } from 'react';
import {
  Alert,
  Linking,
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
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { WorkLink, LinkSection } from '../types';
import { addLink, updateLink, deleteLink } from '../services/links.service';
import {
  addLinkSection,
  updateLinkSection,
  deleteLinkSection,
} from '../services/linkSections.service';
import { LinkModal } from '../components/links/LinkModal';
import { FolderModal } from '../components/links/FolderModal';
import { SectionModal } from '../components/links/SectionModal';
import { getTileColor } from '../components/links/tileColors';

// ── Constants ─────────────────────────────────────────────────────────────────

const COLS = Platform.OS === 'web' ? 12 : 6;

const SECTION_PALETTE = ['#6366f1','#10b981','#f59e0b','#8b5cf6','#06b6d4','#ec4899','#ef4444','#f97316'];

function sectionColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) & 0x7fffffff;
  return SECTION_PALETTE[h % SECTION_PALETTE.length];
}
const H_PAD = 16;
const GAP = 10;
const CARD_MARGIN_H = 14;
const CARD_PADDING = 14;

// ── Helpers ───────────────────────────────────────────────────────────────────

function openUrl(url: string) {
  const href = url.startsWith('http') ? url : `https://${url}`;
  Linking.openURL(href).catch(() =>
    Alert.alert('Cannot open URL', 'Make sure the address is valid.'),
  );
}

function matchesSearch(link: WorkLink, term: string): boolean {
  const q = term.toLowerCase();
  return (
    link.title.toLowerCase().includes(q) ||
    link.description.toLowerCase().includes(q) ||
    link.tags.some((t) => t.toLowerCase().includes(q))
  );
}

// ── Tile components ───────────────────────────────────────────────────────────

function LinkTile({
  link,
  size,
  editMode,
  badge,
  onPress,
  onDelete,
}: {
  link: WorkLink;
  size: number;
  editMode: boolean;
  badge?: number;
  onPress: () => void;
  onDelete: () => void;
}) {
  const { bg, fg } = getTileColor(link.title);
  const iconChar = link.icon?.trim() || link.title[0]?.toUpperCase() || '?';
  const isFolder = link.isFolder;

  return (
    <View style={{ width: size }}>
      <TouchableOpacity
        style={[tile.box, { width: size, height: size, backgroundColor: bg }]}
        onPress={onPress}
        activeOpacity={0.75}
      >
        {isFolder ? (
          iconChar.length <= 2 && iconChar.codePointAt(0)! > 127 ? (
            <Text style={[tile.icon, { fontSize: size * 0.36 }]}>{iconChar}</Text>
          ) : (
            <Ionicons name="folder-open-outline" size={size * 0.36} color={fg} />
          )
        ) : (
          <Text style={[tile.icon, { color: fg, fontSize: size * 0.36 }]}>{iconChar}</Text>
        )}

        {isFolder && badge !== undefined && badge > 0 && (
          <View style={tile.countBadge}>
            <Text style={tile.countText}>{badge}</Text>
          </View>
        )}

        {editMode && (
          <TouchableOpacity style={tile.deleteBadge} onPress={onDelete} hitSlop={4}>
            <Ionicons name="close-circle" size={18} color="#ef4444" />
          </TouchableOpacity>
        )}
      </TouchableOpacity>
      <Text style={[tile.label, { width: size }]} numberOfLines={1}>{link.title}</Text>
    </View>
  );
}

function AddTile({ size, onPress }: { size: number; onPress: () => void }) {
  return (
    <View style={{ width: size }}>
      <TouchableOpacity
        style={[tile.box, tile.addBox, { width: size, height: size }]}
        onPress={onPress}
        activeOpacity={0.75}
      >
        <Ionicons name="add" size={size * 0.36} color="#6366f1" />
      </TouchableOpacity>
      <Text style={[tile.label, tile.addLabel, { width: size }]}>Add</Text>
    </View>
  );
}

// ── Search result row ─────────────────────────────────────────────────────────

function SearchRow({
  link,
  onPress,
  onEdit,
}: {
  link: WorkLink;
  onPress: () => void;
  onEdit: () => void;
}) {
  const { bg, fg } = getTileColor(link.title);
  const iconChar = link.icon?.trim() || link.title[0]?.toUpperCase() || '?';

  return (
    <TouchableOpacity style={row.container} onPress={onPress} activeOpacity={0.7}>
      <View style={[row.icon, { backgroundColor: bg }]}>
        {link.isFolder ? (
          <Ionicons name="folder-open-outline" size={18} color={fg} />
        ) : (
          <Text style={[row.iconText, { color: fg }]}>{iconChar}</Text>
        )}
      </View>
      <View style={row.content}>
        <Text style={row.title} numberOfLines={1}>{link.title}</Text>
        {link.description ? (
          <Text style={row.desc} numberOfLines={1}>{link.description}</Text>
        ) : link.tags.length > 0 ? (
          <Text style={row.desc} numberOfLines={1}>{link.tags.join(' · ')}</Text>
        ) : null}
      </View>
      <TouchableOpacity onPress={onEdit} hitSlop={8} style={row.editBtn}>
        <Ionicons name="create-outline" size={16} color="#94a3b8" />
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

// ── Section group ─────────────────────────────────────────────────────────────

function SectionGroup({
  section,
  links,
  tileSize,
  editMode,
  childCountFor,
  onTilePress,
  onDeleteTile,
  onAddTile,
  onEditSection,
  onDeleteSection,
}: {
  section: LinkSection;
  links: WorkLink[];
  tileSize: number;
  editMode: boolean;
  childCountFor: (id: string) => number;
  onTilePress: (link: WorkLink) => void;
  onDeleteTile: (linkId: string) => void;
  onAddTile: () => void;
  onEditSection: () => void;
  onDeleteSection: () => void;
}) {
  const color = sectionColor(section.name);
  return (
    <View style={[sec.card, { borderLeftWidth: 4, borderLeftColor: color }]}>
      <View style={sec.header}>
        <Text style={[sec.name, { color }]}>{section.name}</Text>
        {editMode && (
          <View style={sec.headerActions}>
            <TouchableOpacity onPress={onEditSection} hitSlop={8} style={sec.iconBtn}>
              <Ionicons name="pencil-outline" size={15} color="#64748b" />
            </TouchableOpacity>
            <TouchableOpacity onPress={onDeleteSection} hitSlop={8} style={sec.iconBtn}>
              <Ionicons name="trash-outline" size={15} color="#ef4444" />
            </TouchableOpacity>
          </View>
        )}
      </View>
      <View style={[sec.tileRow, { gap: GAP }]}>
        {links.map((link) => (
          <View key={link.id} style={{ marginBottom: GAP }}>
            <LinkTile
              link={link}
              size={tileSize}
              editMode={editMode}
              badge={link.isFolder ? childCountFor(link.id) : undefined}
              onPress={() => onTilePress(link)}
              onDelete={() => onDeleteTile(link.id)}
            />
          </View>
        ))}
        <View style={{ marginBottom: GAP }}>
          <AddTile size={tileSize} onPress={onAddTile} />
        </View>
      </View>
    </View>
  );
}

// ── LinksScreen ───────────────────────────────────────────────────────────────

export function LinksScreen() {
  const { user } = useAuth();
  const { links: allLinks, linkSections: sections } = useData();
  const { width: screenWidth } = useWindowDimensions();
  const [search, setSearch] = useState('');
  const [editMode, setEditMode] = useState(false);
  const [folderEditMode, setFolderEditMode] = useState(false);

  // Folder modal
  const [openFolderId, setOpenFolderId] = useState<string | null>(null);

  // Link modal
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [editingLink, setEditingLink] = useState<WorkLink | null>(null);
  const [linkModalFolderId, setLinkModalFolderId] = useState<string | null>(null);
  const [linkModalSectionId, setLinkModalSectionId] = useState<string | null>(null);
  const [linkModalAllowFolder, setLinkModalAllowFolder] = useState(false);

  // Section modal
  const [showSectionModal, setShowSectionModal] = useState(false);
  const [editingSection, setEditingSection] = useState<LinkSection | null>(null);

  const cardInnerWidth = screenWidth - 2 * CARD_MARGIN_H - 2 * CARD_PADDING;
  const tileSize = Math.floor((cardInnerWidth - GAP * (COLS - 1)) / COLS);

  // ── Derived data ─────────────────────────────────────────────────────────────

  const rootLinks = useMemo(
    () => allLinks.filter((l) => l.parentId === null),
    [allLinks],
  );

  const childCountFor = (folderId: string) =>
    allLinks.filter((l) => l.parentId === folderId).length;

  const openFolder = openFolderId
    ? allLinks.find((l) => l.id === openFolderId) ?? null
    : null;

  const folderChildren = useMemo(
    () => allLinks.filter((l) => l.parentId === openFolderId),
    [allLinks, openFolderId],
  );

  const searchResults = useMemo(() => {
    if (!search.trim()) return [];
    return allLinks.filter((l) => matchesSearch(l, search));
  }, [allLinks, search]);

  const linksBySection = useMemo(() => {
    const map: Record<string, WorkLink[]> = { __unsectioned__: [] };
    for (const s of sections) map[s.id] = [];
    for (const l of rootLinks) {
      if (l.sectionId && map[l.sectionId]) {
        map[l.sectionId].push(l);
      } else {
        map['__unsectioned__'].push(l);
      }
    }
    return map;
  }, [rootLinks, sections]);

  // ── Link handlers ─────────────────────────────────────────────────────────────

  function openAddLink(sectionId: string | null = null) {
    setEditingLink(null);
    setLinkModalFolderId(null);
    setLinkModalSectionId(sectionId);
    setLinkModalAllowFolder(true);
    setShowLinkModal(true);
  }

  function openAddChild(folderId: string) {
    setEditingLink(null);
    setLinkModalFolderId(folderId);
    setLinkModalSectionId(null);
    setLinkModalAllowFolder(false);
    setShowLinkModal(true);
  }

  function openEditLink(link: WorkLink) {
    setEditingLink(link);
    setLinkModalFolderId(null);
    setLinkModalSectionId(null);
    setLinkModalAllowFolder(false);
    setShowLinkModal(true);
  }

  function closeLinkModal() {
    setShowLinkModal(false);
    setEditingLink(null);
  }

  async function handleSave(link: Omit<WorkLink, 'id'>) {
    if (!user) return;
    await addLink(user.uid, link);
    closeLinkModal();
  }

  async function handleUpdate(linkId: string, updates: Partial<Omit<WorkLink, 'id'>>) {
    if (!user) return;
    await updateLink(user.uid, linkId, updates);
    closeLinkModal();
  }

  function handleDelete(linkId: string) {
    if (!user) return;
    const link = allLinks.find((l) => l.id === linkId);
    const isFolder = link?.isFolder;

    const deleteIt = async () => {
      if (isFolder) {
        const children = allLinks.filter((l) => l.parentId === linkId);
        await Promise.all(children.map((c) => deleteLink(user.uid, c.id)));
      }
      await deleteLink(user.uid, linkId);
      if (openFolderId === linkId) setOpenFolderId(null);
      closeLinkModal();
    };

    Alert.alert('Delete', isFolder ? 'This will also delete all links inside this folder.' : 'Remove this link?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: deleteIt },
    ]);
  }

  function handleTilePress(link: WorkLink) {
    if (editMode) {
      openEditLink(link);
    } else if (link.isFolder) {
      setFolderEditMode(false);
      setOpenFolderId(link.id);
    } else {
      openUrl(link.url);
    }
  }

  // ── Section handlers ──────────────────────────────────────────────────────────

  async function handleSaveSection(name: string) {
    if (!user) return;
    if (editingSection) {
      await updateLinkSection(user.uid, editingSection.id, { name });
    } else {
      const nextOrder = sections.length > 0 ? sections[sections.length - 1].order + 1 : 0;
      await addLinkSection(user.uid, name, nextOrder);
    }
    setShowSectionModal(false);
    setEditingSection(null);
  }

  function handleDeleteSection(sectionId: string) {
    if (!user) return;
    const doDelete = async () => {
      // Move all section links to unsectioned
      const sectionLinks = rootLinks.filter((l) => l.sectionId === sectionId);
      await Promise.all(sectionLinks.map((l) => updateLink(user.uid, l.id, { sectionId: null })));
      await deleteLinkSection(user.uid, sectionId);
      setShowSectionModal(false);
      setEditingSection(null);
    };
    Alert.alert('Delete Section', 'Links will be moved to Unsectioned.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: doDelete },
    ]);
  }

  // ── Render ────────────────────────────────────────────────────────────────────

  const isSearching = search.trim().length > 0;
  const unsectionedLinks = linksBySection['__unsectioned__'] ?? [];
  const hasSections = sections.length > 0;

  return (
    <View style={styles.root}>

      {/* ── Toolbar ──────────────────────────────────────────────── */}
      <View style={styles.toolbar}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={16} color="#94a3b8" />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search by title, tag, or description…"
            placeholderTextColor="#94a3b8"
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
            returnKeyType="search"
          />
        </View>
        {!isSearching && (
          <TouchableOpacity
            style={[styles.editToggle, editMode && styles.editToggleActive]}
            onPress={() => setEditMode((v) => !v)}
            activeOpacity={0.7}
          >
            <Text style={[styles.editToggleText, editMode && styles.editToggleTextActive]}>
              {editMode ? 'Done' : 'Edit'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* ── Search results ────────────────────────────────────────── */}
      {isSearching ? (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.searchContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {searchResults.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="search-outline" size={40} color="#cbd5e1" />
              <Text style={styles.emptyTitle}>No results</Text>
              <Text style={styles.emptyHint}>Try a different search term.</Text>
            </View>
          ) : (
            searchResults.map((link) => (
              <SearchRow
                key={link.id}
                link={link}
                onPress={() => link.isFolder ? setOpenFolderId(link.id) : openUrl(link.url)}
                onEdit={() => openEditLink(link)}
              />
            ))
          )}
        </ScrollView>

      ) : !hasSections ? (
        /* ── Flat grid (no sections yet) ─────────────────────────── */
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.flatGridWrap}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.flatGridCard}>
            {rootLinks.length === 0 && (
              <View style={styles.emptyState}>
                <Ionicons name="apps-outline" size={48} color="#cbd5e1" />
                <Text style={styles.emptyTitle}>No links yet</Text>
                <Text style={styles.emptyHint}>Tap Add to save your first link or folder.</Text>
              </View>
            )}

            <View style={[styles.flatGrid, { gap: GAP }]}>
              {rootLinks.map((link) => (
                <View key={link.id} style={{ marginBottom: GAP }}>
                  <LinkTile
                    link={link}
                    size={tileSize}
                    editMode={editMode}
                    badge={link.isFolder ? childCountFor(link.id) : undefined}
                    onPress={() => handleTilePress(link)}
                    onDelete={() => handleDelete(link.id)}
                  />
                </View>
              ))}

              <View style={{ marginBottom: GAP }}>
                <AddTile size={tileSize} onPress={() => openAddLink(null)} />
              </View>
            </View>

            <View style={styles.newSectionRow}>
              <TouchableOpacity
                style={styles.newSectionBtn}
                onPress={() => { setEditingSection(null); setShowSectionModal(true); }}
                activeOpacity={0.7}
              >
                <Ionicons name="add-circle-outline" size={16} color="#6366f1" />
                <Text style={styles.newSectionText}>New Section</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>

      ) : (
        /* ── Sectioned layout ────────────────────────────────────── */
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.sectionedContent}
          showsVerticalScrollIndicator={false}
        >
          {sections.map((section) => (
            <SectionGroup
              key={section.id}
              section={section}
              links={linksBySection[section.id] ?? []}
              tileSize={tileSize}
              editMode={editMode}
              childCountFor={childCountFor}
              onTilePress={handleTilePress}
              onDeleteTile={handleDelete}
              onAddTile={() => openAddLink(section.id)}
              onEditSection={() => { setEditingSection(section); setShowSectionModal(true); }}
              onDeleteSection={() => handleDeleteSection(section.id)}
            />
          ))}

          {/* Unsectioned tiles */}
          {unsectionedLinks.length > 0 && (
            <View style={sec.card}>
              <View style={sec.header}>
                <Text style={[sec.name, { color: '#94a3b8' }]}>Other</Text>
              </View>
              <View style={[sec.tileRow, { gap: GAP }]}>
                {unsectionedLinks.map((link) => (
                  <View key={link.id} style={{ marginBottom: GAP }}>
                    <LinkTile
                      link={link}
                      size={tileSize}
                      editMode={editMode}
                      badge={link.isFolder ? childCountFor(link.id) : undefined}
                      onPress={() => handleTilePress(link)}
                      onDelete={() => handleDelete(link.id)}
                    />
                  </View>
                ))}
                <View style={{ marginBottom: GAP }}>
                  <AddTile size={tileSize} onPress={() => openAddLink(null)} />
                </View>
              </View>
            </View>
          )}

          <View style={styles.newSectionRow}>
            <TouchableOpacity
              style={styles.newSectionBtn}
              onPress={() => { setEditingSection(null); setShowSectionModal(true); }}
              activeOpacity={0.7}
            >
              <Ionicons name="add-circle-outline" size={16} color="#6366f1" />
              <Text style={styles.newSectionText}>New Section</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}

      {/* ── Folder modal ──────────────────────────────────────────── */}
      <FolderModal
        visible={!!openFolderId && !isSearching && !showLinkModal}
        folder={openFolder}
        children={folderChildren}
        editMode={folderEditMode}
        onToggleEditMode={() => setFolderEditMode((v) => !v)}
        onClose={() => { setOpenFolderId(null); setFolderEditMode(false); }}
        onAddChild={() => openFolderId && openAddChild(openFolderId)}
        onEditChild={openEditLink}
        onDeleteChild={handleDelete}
        onOpenLink={openUrl}
      />

      {/* ── Link add/edit modal ───────────────────────────────────── */}
      <LinkModal
        visible={showLinkModal}
        editLink={editingLink}
        folderId={linkModalFolderId}
        sectionId={linkModalSectionId}
        sections={sections}
        allowFolder={linkModalAllowFolder}
        onClose={closeLinkModal}
        onSave={handleSave}
        onUpdate={handleUpdate}
        onDelete={handleDelete}
      />

      {/* ── Section modal ─────────────────────────────────────────── */}
      <SectionModal
        visible={showSectionModal}
        editSection={editingSection}
        onClose={() => { setShowSectionModal(false); setEditingSection(null); }}
        onSave={handleSaveSection}
        onDelete={handleDeleteSection}
      />

    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const SLATE_900 = '#0f172a';
const SLATE_500 = '#64748b';
const SLATE_400 = '#94a3b8';
const SLATE_200 = '#e2e8f0';

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8fafc' },

  // Toolbar
  toolbar: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 16, paddingVertical: 10,
    backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: SLATE_200,
  },
  searchBar: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#f1f5f9', borderRadius: 10, paddingHorizontal: 12, height: 38,
  },
  searchInput: { flex: 1, fontSize: 14, color: SLATE_900 },
  editToggle: {
    paddingHorizontal: 14, paddingVertical: 7,
    borderRadius: 8, borderWidth: 1.5, borderColor: SLATE_200,
    backgroundColor: '#fff',
  },
  editToggleActive: { backgroundColor: '#6366f1', borderColor: '#6366f1' },
  editToggleText: { fontSize: 13, fontWeight: '600', color: SLATE_500 },
  editToggleTextActive: { color: '#fff' },

  // Scroll containers
  scroll: { flex: 1 },
  flatGridWrap: { paddingHorizontal: CARD_MARGIN_H, paddingTop: 12, paddingBottom: 32 },
  flatGridCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: CARD_PADDING,
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: '#0f172a',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.06,
          shadowRadius: 12,
        }
      : { elevation: 4 }),
  },
  flatGrid: {
    flexDirection: 'row', flexWrap: 'wrap',
    paddingBottom: 4,
  },
  sectionedContent: { paddingHorizontal: CARD_MARGIN_H, paddingTop: 12, paddingBottom: 32 },

  // Search
  searchContent: { padding: 12, paddingBottom: 40, gap: 4 },

  // Empty state
  emptyState: { width: '100%', alignItems: 'center', paddingVertical: 64, gap: 10 },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: SLATE_500 },
  emptyHint: { fontSize: 14, color: SLATE_400, textAlign: 'center' },

  // New section CTA
  newSectionRow: { paddingHorizontal: H_PAD, paddingTop: 8, paddingBottom: 8 },
  newSectionBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 10, borderRadius: 10,
    borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#6366f1',
    backgroundColor: '#f5f3ff',
  },
  newSectionText: { fontSize: 13, fontWeight: '600', color: '#6366f1' },
});

// ── Section group styles ──────────────────────────────────────────────────────

const cardShadow = Platform.OS === 'ios'
  ? {
      shadowColor: '#0f172a',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.06,
      shadowRadius: 12,
    }
  : { elevation: 4 };

const sec = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: CARD_PADDING,
    marginBottom: 12,
    ...cardShadow,
  },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 0, paddingTop: 2, paddingBottom: 10,
  },
  name: {
    fontSize: 11, fontWeight: '700', color: SLATE_500,
    textTransform: 'uppercase', letterSpacing: 0.8, flex: 1,
  },
  headerActions: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  iconBtn: { padding: 2 },
  tileRow: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 0 },
});

// ── Tile styles ───────────────────────────────────────────────────────────────

const tileShadow = Platform.OS === 'ios'
  ? {
      shadowColor: '#0f172a',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 6,
    }
  : { elevation: 2 };

const tile = StyleSheet.create({
  box: {
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    ...tileShadow,
  },
  icon: { textAlign: 'center' },
  label: {
    marginTop: 5, fontSize: 9, fontWeight: '600', color: SLATE_900,
    textAlign: 'center', paddingHorizontal: 1,
  },
  countBadge: {
    position: 'absolute', bottom: 3, right: 3,
    backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: 5,
    paddingHorizontal: 3, paddingVertical: 1,
  },
  countText: { fontSize: 8, color: '#fff', fontWeight: '700' },
  deleteBadge: { position: 'absolute', top: 2, right: 2, backgroundColor: '#fff', borderRadius: 10 },
  addBox: { backgroundColor: '#f5f3ff', borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#6366f1' },
  addLabel: { color: '#6366f1' },
});

// ── Search row styles ─────────────────────────────────────────────────────────

const row = StyleSheet.create({
  container: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#fff', borderRadius: 12,
    paddingVertical: 10, paddingHorizontal: 14,
    borderWidth: 1, borderColor: SLATE_200,
  },
  icon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  iconText: { fontSize: 18, fontWeight: '600' },
  content: { flex: 1 },
  title: { fontSize: 14, fontWeight: '600', color: SLATE_900 },
  desc: { fontSize: 12, color: SLATE_500, marginTop: 1 },
  editBtn: { padding: 4 },
});
