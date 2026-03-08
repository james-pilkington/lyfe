import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Path, Svg } from 'react-native-svg';
import { Timestamp } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { StickyNote } from '../types';
import {
  addNote as addNoteDoc,
  updateNote as updateNoteDoc,
  deleteNote as deleteNoteDoc,
} from '../services/notes.service';
import {
  addStroke as addStrokeDoc,
  deleteStroke as deleteStrokeDoc,
} from '../services/strokes.service';

// ── Constants ─────────────────────────────────────────────────────────────────

// Logical board size — larger than any phone screen so there is real room to
// draw, but bounded so the edges are reachable at low zoom levels.
const BOARD_W  = 1400;
const BOARD_H  = 1400;

const NOTE_W      = 160;
const NOTE_H      = 130;
const PEN_COLOR   = '#1e293b';
const PEN_WIDTH   = 3;
const NOTE_COLORS = ['#fef9c3', '#fce7f3', '#dcfce7', '#e0f2fe', '#f3e8ff'];
const ZOOM_STEP   = 0.25;
const ZOOM_MIN    = 0.25; // lets the user zoom out enough to see all board edges
const ZOOM_MAX    = 3;
const PAN_MARGIN  = 80;  // minimum pixels of board that must stay visible

// ── Types ─────────────────────────────────────────────────────────────────────

type Mode = 'draw' | 'select';

// ── NoteCard ──────────────────────────────────────────────────────────────────
//
// Rendered inside the scaled+translated board layer so x/y are board coords.
// Screen-pixel pan translations must be divided by zoom to stay in board space.

interface NoteCardProps {
  note: StickyNote;
  mode: Mode;
  zoomSV: SharedValue<number>;
  onDragEnd: (id: string, bx: number, by: number) => void;
  onTextChange: (id: string, text: string) => void;
  onDelete: (id: string) => void;
}

function NoteCard({ note, mode, zoomSV, onDragEnd, onTextChange, onDelete }: NoteCardProps) {
  const x        = useSharedValue(note.x);
  const y        = useSharedValue(note.y);
  const startX   = useSharedValue(note.x);
  const startY   = useSharedValue(note.y);
  const dragging = useSharedValue(false);

  // Local text state so typing is responsive; debounces the Firestore write.
  const [localText, setLocalText] = useState(note.text);
  const textTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!dragging.value) {
      x.value = note.x;
      y.value = note.y;
    }
  }, [note.x, note.y]);

  // Sync text from Firestore if changed externally (another device, etc.)
  useEffect(() => { setLocalText(note.text); }, [note.text]);

  function handleLocalText(t: string) {
    setLocalText(t);
    if (textTimer.current) clearTimeout(textTimer.current);
    textTimer.current = setTimeout(() => onTextChange(note.id, t), 600);
  }

  const panGesture = Gesture.Pan()
    .enabled(mode === 'select')
    .minDistance(6)
    .onBegin(() => {
      'worklet';
      startX.value   = x.value;
      startY.value   = y.value;
      dragging.value = true;
    })
    .onUpdate((e) => {
      'worklet';
      // Finger deltas are screen px; divide by zoom to convert to board coords.
      x.value = startX.value + e.translationX / zoomSV.value;
      y.value = startY.value + e.translationY / zoomSV.value;
    })
    .onEnd(() => {
      'worklet';
      dragging.value = false;
      runOnJS(onDragEnd)(note.id, x.value, y.value);
    })
    .onFinalize(() => {
      'worklet';
      dragging.value = false;
    });

  const animStyle = useAnimatedStyle(() => ({
    position: 'absolute',
    left: x.value,
    top:  y.value,
  }));

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View style={[noteStyles.card, { backgroundColor: note.color }, animStyle]}>
        <View style={noteStyles.header}>
          <View style={noteStyles.grip}>
            {[0, 1, 2].map((i) => <View key={i} style={noteStyles.gripDot} />)}
          </View>
          <TouchableOpacity onPress={() => onDelete(note.id)} hitSlop={10} activeOpacity={0.7}>
            <Ionicons name="close" size={15} color="rgba(0,0,0,0.4)" />
          </TouchableOpacity>
        </View>
        <TextInput
          style={noteStyles.input}
          value={localText}
          onChangeText={handleLocalText}
          multiline
          placeholder="Type here…"
          placeholderTextColor="rgba(0,0,0,0.28)"
          editable={mode === 'select'}
          scrollEnabled={false}
        />
      </Animated.View>
    </GestureDetector>
  );
}

// ── NotesScreen ────────────────────────────────────────────────────────────────

export function NotesScreen() {
  const { width, height } = useWindowDimensions();
  const insets             = useSafeAreaInsets();
  const { user }           = useAuth();
  const { notes, strokes } = useData();

  // Visible canvas paper dimensions (the viewport window into the board).
  const CANVAS_W = width - 24;
  const CANVAS_H = height - insets.top - insets.bottom - 106;

  // ── State ──────────────────────────────────────────────────────────────────

  const [mode,        setMode]        = useState<Mode>('select');
  const [currentPath, setCurrentPath] = useState('');

  const [zoom, setZoom] = useState(1);

  // Alias strokes from DataContext — DrawingStroke has d/color/strokeWidth fields
  // that map directly to what the SVG renderer expects.
  const paths = strokes;

  // ── Shared values ──────────────────────────────────────────────────────────
  //
  // Coordinate system:
  //   Board point (bx, by)  →  screen point: (panX + bx*zoom,  panY + by*zoom)
  //   Screen point (sx, sy) →  board point:  ((sx-panX)/zoom,  (sy-panY)/zoom)
  //
  // panX/panY = screen position of the board's top-left corner.
  // Initially centred in the canvas paper at zoom = 1.

  const INIT_PAN_X = (CANVAS_W - BOARD_W) / 2;
  const INIT_PAN_Y = (CANVAS_H - BOARD_H) / 2;

  const zoomSV    = useSharedValue(1);
  const panXSV    = useSharedValue(INIT_PAN_X);
  const panYSV    = useSharedValue(INIT_PAN_Y);
  const panStartX = useSharedValue(INIT_PAN_X);
  const panStartY = useSharedValue(INIT_PAN_Y);

  // JS-thread mirrors — updated once per gesture so draw handlers are correct.
  const panXRef = useRef(INIT_PAN_X);
  const panYRef = useRef(INIT_PAN_Y);
  const zoomRef = useRef(1);

  const pathRef    = useRef('');
  const rafRef     = useRef<ReturnType<typeof setTimeout> | null>(null);
  const colorIndex = useRef(0);

  // ── Helpers ────────────────────────────────────────────────────────────────

  function toBoard(sx: number, sy: number) {
    const z = zoomRef.current;
    return {
      x: (sx - panXRef.current) / z,
      y: (sy - panYRef.current) / z,
    };
  }

  function viewportCenter() {
    const z = zoomRef.current;
    return {
      x: (CANVAS_W / 2 - panXRef.current) / z,
      y: (CANVAS_H / 2 - panYRef.current) / z,
    };
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  function startDraw(sx: number, sy: number) {
    const { x, y } = toBoard(sx, sy);
    const d = `M${x.toFixed(1)},${y.toFixed(1)}`;
    pathRef.current = d;
    setCurrentPath(d);
  }

  function continueDraw(sx: number, sy: number) {
    const { x, y } = toBoard(sx, sy);
    pathRef.current += ` L${x.toFixed(1)},${y.toFixed(1)}`;
    if (!rafRef.current) {
      rafRef.current = setTimeout(() => {
        setCurrentPath(pathRef.current);
        rafRef.current = null;
      }, 16);
    }
  }

  // function endDraw() {
  //   if (rafRef.current) { clearTimeout(rafRef.current); rafRef.current = null; }
  //   if (pathRef.current.length > 4) {
  //     setPaths((prev) => [
  //       ...prev,
  //       { id: `${Date.now()}`, d: pathRef.current, color: PEN_COLOR, strokeWidth: PEN_WIDTH },
  //     ]);
  //   }
  //   pathRef.current = '';
  //   setCurrentPath('');
  // }

  function endDraw() {
    if (rafRef.current) { clearTimeout(rafRef.current); rafRef.current = null; }
    const finalPath = pathRef.current;
    if (finalPath.length > 4 && user) {
      addStrokeDoc(user.uid, {
        d: finalPath,
        color: PEN_COLOR,
        strokeWidth: PEN_WIDTH,
        createdAt: Timestamp.now(),
      });
    }
    pathRef.current = '';
    setCurrentPath('');
  }

  const drawGesture = Gesture.Pan()
    .enabled(mode === 'draw')
    .minDistance(0)
    .onBegin((e) => { 'worklet'; runOnJS(startDraw)(e.x, e.y); })
    .onUpdate((e) => { 'worklet'; runOnJS(continueDraw)(e.x, e.y); })
    .onFinalize(() => { 'worklet'; runOnJS(endDraw)(); });

  // ── Viewport pan (select mode) ─────────────────────────────────────────────
  //
  // Pans the content inside the fixed canvas paper (Miro-style).
  // Clamped in the worklet so you can always see at least PAN_MARGIN pixels
  // of board — no need for a JS round-trip on every frame.

  function commitPan(px: number, py: number) {
    panXRef.current = px;
    panYRef.current = py;
  }

  const cw = CANVAS_W; // captured in closure so worklet can read them
  const ch = CANVAS_H;

  const selectPan = Gesture.Pan()
    .enabled(mode === 'select')
    .minDistance(8)
    .onBegin(() => {
      'worklet';
      panStartX.value = panXSV.value;
      panStartY.value = panYSV.value;
    })
    .onUpdate((e) => {
      'worklet';
      const z = zoomSV.value;
      const raw_x = panStartX.value + e.translationX;
      const raw_y = panStartY.value + e.translationY;
      // Clamp: board must keep at least PAN_MARGIN px inside the canvas paper.
      panXSV.value = Math.min(cw - PAN_MARGIN, Math.max(PAN_MARGIN - BOARD_W * z, raw_x));
      panYSV.value = Math.min(ch - PAN_MARGIN, Math.max(PAN_MARGIN - BOARD_H * z, raw_y));
    })
    .onEnd(() => {
      'worklet';
      runOnJS(commitPan)(panXSV.value, panYSV.value);
    });

  const canvasGesture = Gesture.Race(drawGesture, selectPan);

  // ── Notes ──────────────────────────────────────────────────────────────────

  async function addNote() {
    if (!user) return;
    const color = NOTE_COLORS[colorIndex.current % NOTE_COLORS.length];
    colorIndex.current++;
    const scatter = () => (Math.random() - 0.5) * 80;
    const { x: vcx, y: vcy } = viewportCenter();
    await addNoteDoc(user.uid, {
      text: '',
      color,
      x: Math.max(8, Math.min(BOARD_W - NOTE_W - 8, vcx - NOTE_W / 2 + scatter())),
      y: Math.max(8, Math.min(BOARD_H - NOTE_H - 8, vcy - NOTE_H / 2 + scatter())),
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    setMode('select');
  }

  const handleDragEnd = useCallback((id: string, bx: number, by: number) => {
    if (!user) return;
    updateNoteDoc(user.uid, id, { x: bx, y: by, updatedAt: Timestamp.now() });
  }, [user]);

  const handleTextChange = useCallback((id: string, text: string) => {
    if (!user) return;
    updateNoteDoc(user.uid, id, { text, updatedAt: Timestamp.now() });
  }, [user]);

  const handleDelete = useCallback((id: string) => {
    if (!user) return;
    deleteNoteDoc(user.uid, id);
  }, [user]);

  // ── Zoom ───────────────────────────────────────────────────────────────────

  function applyZoom(next: number) {
    // Keep the viewport centre fixed as zoom changes so it feels natural.
    const prev = zoomRef.current;
    const cx   = CANVAS_W / 2;
    const cy   = CANVAS_H / 2;
    const newPanX = cx - (cx - panXRef.current) * (next / prev);
    const newPanY = cy - (cy - panYRef.current) * (next / prev);
    zoomSV.value  = next;
    panXSV.value  = newPanX;
    panYSV.value  = newPanY;
    zoomRef.current = next;
    panXRef.current = newPanX;
    panYRef.current = newPanY;
    setZoom(next);
  }

  function zoomIn()  { applyZoom(+(Math.min(ZOOM_MAX, zoom + ZOOM_STEP).toFixed(2))); }
  function zoomOut() { applyZoom(+(Math.max(ZOOM_MIN, zoom - ZOOM_STEP).toFixed(2))); }

  // ── Animated styles ────────────────────────────────────────────────────────

  // Board layer: explicit BOARD_W × BOARD_H, positioned so its top-left corner
  // sits at (panX, panY) on screen.  The formula for `left` compensates for
  // React Native's centre-origin scale transform:
  //   visual_top_left = (left + W/2*(1-zoom),  top + H/2*(1-zoom))
  //   → set left = panX + W/2*(zoom-1)  so  visual_top_left = panX  ✓
  const boardStyle = useAnimatedStyle(() => ({
    position:  'absolute',
    width:     BOARD_W,
    height:    BOARD_H,
    left:      panXSV.value + BOARD_W / 2 * (zoomSV.value - 1),
    top:       panYSV.value + BOARD_H / 2 * (zoomSV.value - 1),
    transform: [{ scale: zoomSV.value }],
  }));

  // Hairline border that outlines the board boundary at constant screen width,
  // regardless of zoom. Positioned separately from the scaled board layer.
  const boardOutlineStyle = useAnimatedStyle(() => ({
    position:     'absolute',
    left:         panXSV.value,
    top:          panYSV.value,
    width:        BOARD_W * zoomSV.value,
    height:       BOARD_H * zoomSV.value,
    borderWidth:  1.5,
    borderColor:  '#94a3b8',
    borderRadius: 4,
  }));

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <View style={styles.root}>

      {/* ── Canvas paper (viewport window, stays fixed on screen) ──────── */}
      <GestureDetector gesture={canvasGesture}>
        <View style={[styles.canvas, {
          width:     CANVAS_W,
          height:    CANVAS_H,
          marginTop: insets.top + 16,
          alignSelf: 'center',
        }]}>

          {/* Board content — SVG paths + notes all scale together. */}
          <Animated.View style={[styles.board, boardStyle]} pointerEvents="box-none">
            <Svg
              style={StyleSheet.absoluteFillObject}
              width={BOARD_W}
              height={BOARD_H}
              pointerEvents="none"
            >
              {paths.map((p) => (
                <Path
                  key={p.id}
                  d={p.d}
                  stroke={p.color}
                  strokeWidth={p.strokeWidth}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              ))}
              {currentPath ? (
                <Path
                  d={currentPath}
                  stroke={PEN_COLOR}
                  strokeWidth={PEN_WIDTH}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              ) : null}
            </Svg>

            {notes.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                mode={mode}
                zoomSV={zoomSV}
                onDragEnd={handleDragEnd}
                onTextChange={handleTextChange}
                onDelete={handleDelete}
              />
            ))}
          </Animated.View>

          {/* Hairline board boundary — constant 1.5 px regardless of zoom. */}
          <Animated.View style={boardOutlineStyle} pointerEvents="none" />

          {/* Empty-state hint — outside the scaled layer so it stays readable. */}
          {notes.length === 0 && paths.length === 0 && (
            <View style={styles.empty} pointerEvents="none">
              <Ionicons name="easel-outline" size={52} color="#cbd5e1" />
              <Text style={styles.emptyTitle}>Blank canvas</Text>
              <Text style={styles.emptyHint}>
                {mode === 'draw'
                  ? 'Draw freely on the canvas'
                  : 'Drag to pan · zoom out to see bounds · "+ Note" to add'}
              </Text>
            </View>
          )}

        </View>
      </GestureDetector>

      {/* ── Floating toolbar ─────────────────────────────────────────── */}
      <View style={[styles.toolbar, { bottom: insets.bottom + 16 }]}>

        <TouchableOpacity
          style={[styles.toolBtn, mode === 'select' && styles.toolBtnActive]}
          onPress={() => setMode('select')}
          activeOpacity={0.8}
        >
          <Ionicons name="hand-right-outline" size={20} color={mode === 'select' ? '#fff' : '#64748b'} />
          <Text style={[styles.toolLabel, mode === 'select' && styles.toolLabelActive]}>Select</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.toolBtn, mode === 'draw' && styles.toolBtnActive]}
          onPress={() => setMode('draw')}
          activeOpacity={0.8}
        >
          <Ionicons name="pencil-outline" size={20} color={mode === 'draw' ? '#fff' : '#64748b'} />
          <Text style={[styles.toolLabel, mode === 'draw' && styles.toolLabelActive]}>Draw</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.addBtn} onPress={addNote} activeOpacity={0.8}>
          <Ionicons name="add" size={20} color="#fff" />
          <Text style={styles.addBtnText}>Note</Text>
        </TouchableOpacity>

        {paths.length > 0 && (
          <TouchableOpacity
            style={styles.clearBtn}
            onPress={() => { if (user) Promise.all(paths.map((s) => deleteStrokeDoc(user.uid, s.id))); }}
            activeOpacity={0.8}
          >
            <Ionicons name="trash-outline" size={18} color="#ef4444" />
          </TouchableOpacity>
        )}

      </View>

      {/* ── Zoom buttons ─────────────────────────────────────────────── */}
      <View style={[styles.zoomGroup, { bottom: insets.bottom + 16 }]}>
        <TouchableOpacity style={styles.zoomBtn} onPress={zoomIn} disabled={zoom >= ZOOM_MAX} activeOpacity={0.8}>
          <Ionicons name="add" size={18} color={zoom >= ZOOM_MAX ? '#cbd5e1' : '#64748b'} />
        </TouchableOpacity>
        <View style={styles.zoomDivider} />
        <TouchableOpacity style={styles.zoomBtn} onPress={zoomOut} disabled={zoom <= ZOOM_MIN} activeOpacity={0.8}>
          <Ionicons name="remove" size={18} color={zoom <= ZOOM_MIN ? '#cbd5e1' : '#64748b'} />
        </TouchableOpacity>
      </View>

    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const INDIGO    = '#6366f1';
const SLATE_200 = '#e2e8f0';
const SLATE_400 = '#94a3b8';
const SLATE_500 = '#64748b';
const SLATE_900 = '#0f172a';

const FLOAT_SHADOW = Platform.select({
  ios:     { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.10, shadowRadius: 12 },
  default: { elevation: 6 },
});

const styles = StyleSheet.create({
  // Slightly darker than the board so the board boundary is obvious when
  // zoomed out.
  root: { flex: 1, backgroundColor: '#dde3ea' },

  // Viewport window — clips everything outside the board at the canvas edges.
  canvas: {
    backgroundColor: '#e8edf2',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: SLATE_200,
    ...Platform.select({
      ios:     { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 12 },
      default: { elevation: 4 },
    }),
  },

  // The actual drawing board — white paper, scaled and panned inside the canvas.
  board: {
    backgroundColor: '#ffffff',
  },

  empty: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center', justifyContent: 'center',
    gap: 10, paddingHorizontal: 40,
  },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: SLATE_500 },
  emptyHint:  { fontSize: 13, color: SLATE_400, textAlign: 'center', lineHeight: 19 },

  toolbar: {
    position: 'absolute',
    left: 16, right: 72,
    flexDirection: 'row', alignItems: 'center',
    gap: 8, paddingHorizontal: 10, paddingVertical: 8,
    backgroundColor: '#fff', borderRadius: 16,
    borderWidth: 1, borderColor: SLATE_200,
    ...FLOAT_SHADOW,
  },
  toolBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 8, borderRadius: 10,
    borderWidth: 1.5, borderColor: SLATE_200, backgroundColor: '#fff',
  },
  toolBtnActive:   { backgroundColor: INDIGO, borderColor: INDIGO },
  toolLabel:       { fontSize: 13, fontWeight: '600', color: SLATE_500 },
  toolLabelActive: { color: '#fff' },
  addBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 4, paddingVertical: 8, borderRadius: 10, backgroundColor: '#10b981',
  },
  addBtnText: { fontSize: 13, fontWeight: '700', color: '#fff' },
  clearBtn: {
    width: 38, height: 38, alignItems: 'center', justifyContent: 'center',
    borderRadius: 10, borderWidth: 1.5, borderColor: '#fee2e2', backgroundColor: '#fff8f8',
  },

  zoomGroup: {
    position: 'absolute', right: 16,
    backgroundColor: '#fff', borderRadius: 12,
    borderWidth: 1, borderColor: SLATE_200,
    overflow: 'hidden', ...FLOAT_SHADOW,
  },
  zoomBtn:     { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  zoomDivider: { height: 1, backgroundColor: SLATE_200, marginHorizontal: 8 },
});

const noteStyles = StyleSheet.create({
  card: {
    width: NOTE_W, minHeight: NOTE_H,
    borderRadius: 6, overflow: 'hidden',
    ...Platform.select({
      ios:     { shadowColor: '#000', shadowOffset: { width: 2, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8 },
      default: { elevation: 5 },
    }),
  },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 8, paddingVertical: 6,
    backgroundColor: 'rgba(0,0,0,0.06)',
  },
  grip:    { flexDirection: 'row', gap: 3 },
  gripDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: 'rgba(0,0,0,0.2)' },
  input: {
    flex: 1, paddingHorizontal: 10, paddingVertical: 8,
    fontSize: 13, lineHeight: 19, color: SLATE_900,
    minHeight: NOTE_H - 36, textAlignVertical: 'top',
  },
});
