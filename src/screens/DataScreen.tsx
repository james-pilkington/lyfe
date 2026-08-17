import React, { useEffect, useMemo, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { CheckCircle2, Calendar, Activity, Bike, Dumbbell, BarChart2 } from 'lucide-react-native';
import { BarChart, LineChart } from 'react-native-chart-kit';
import Svg, { Circle, Line as SvgLine, Path, Text as SvgText } from 'react-native-svg';
import type { Timestamp } from 'firebase/firestore';

import { useAuth } from '../context/AuthContext';
import { Task, Habit, HabitLog, HealthMetric, Workout } from '../types';
import { subscribeToTasks } from '../services/tasks.service';
import { subscribeToHabits, subscribeToHabitLogs } from '../services/habits.service';
import { subscribeToHealthMetrics } from '../services/healthMetrics.service';
import { subscribeToWorkouts } from '../services/workouts.service';

// ── Habit colour palette — must match HabitsScreen ────────────────────────────
const HABIT_COLORS = [
  '#6366f1', // indigo
  '#f59e0b', // amber
  '#10b981', // emerald
  '#ef4444', // red
  '#3b82f6', // blue
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#14b8a6', // teal
];

// ── Utilities ─────────────────────────────────────────────────────────────────
function toDateStr(d: Date): string { return d.toISOString().slice(0, 10); }

function tsToDate(ts: Timestamp | Date): Date {
  return ts instanceof Date ? ts : (ts as Timestamp).toDate();
}

function trendLineValues(values: number[]): number[] {
  const n = values.length;
  if (n < 2) return values.slice();
  const sumX = (n * (n - 1)) / 2;
  const sumY = values.reduce((a, b) => a + b, 0);
  const sumXY = values.reduce((s, y, x) => s + x * y, 0);
  const sumXX = values.reduce((s, _, x) => s + x * x, 0);
  const denom = n * sumXX - sumX * sumX;
  if (denom === 0) return values.slice();
  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;
  return values.map((_, i) => Math.round((slope * i + intercept) * 10) / 10);
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

// ── Generic card ──────────────────────────────────────────────────────────────
function SectionCard({
  title, icon, children,
}: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <View style={card.wrap}>
      <View style={card.header}>
        <View style={card.iconCircle}>
          {icon}
        </View>
        <Text style={card.title}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

function StatChip({ label, value }: { label: string; value: string | number }) {
  return (
    <View style={chip.wrap}>
      <Text style={chip.val}>{value}</Text>
      <Text style={chip.lbl}>{label}</Text>
    </View>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <View style={empt.wrap}>
      <BarChart2 size={32} color="#cbd5e1" />
      <Text style={empt.txt}>{message}</Text>
    </View>
  );
}

// ── Habit calendar ─────────────────────────────────────────────────────────────

type HabitSlot = { color: string; completed: boolean };
type HabitDayMap = Record<string, HabitSlot[]>; // dateStr -> per-habit slot

const MONTH_NAMES = ['January','February','March','April','May','June',
                     'July','August','September','October','November','December'];

/** Single calendar cell: vertical strips, one per habit. */
function HabitCell({
  size, slots, isFuture, isToday, noHabits,
}: { size: number; slots: HabitSlot[]; isFuture: boolean; isToday: boolean; noHabits: boolean }) {
  const baseStyle: Record<string, unknown> = {
    width: size, height: size, borderRadius: 3, overflow: 'hidden',
    flexDirection: 'row' as const,
    borderWidth: isToday ? 1.5 : 0,
    borderColor: '#6366f1',
  };

  if (isFuture || noHabits || slots.length === 0) {
    return <View style={[baseStyle as any, { backgroundColor: '#f1f5f9' }]} />;
  }

  return (
    <View style={baseStyle as any}>
      {slots.map((s, i) => (
        <View key={i} style={{ flex: 1, backgroundColor: s.completed ? s.color : '#e2e8f0' }} />
      ))}
    </View>
  );
}

function MonthCalendar({
  monthStart, cellSize, habitDayMap, todayStr, noHabits,
}: { monthStart: Date; cellSize: number; habitDayMap: HabitDayMap; todayStr: string; noHabits: boolean }) {
  const year  = monthStart.getFullYear();
  const month = monthStart.getMonth();
  const firstDow    = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const GAP = 2;

  const cells: (number | null)[] = [
    ...Array(firstDow).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = chunk(cells, 7);

  return (
    <View style={{ flex: 1 }}>
      <Text style={calSt.monthName} numberOfLines={1}>
        {MONTH_NAMES[month].slice(0, 3)} {year}
      </Text>
      {/* DOW headers */}
      <View style={[calSt.row, { gap: GAP }]}>
        {['S','M','T','W','T','F','S'].map((d, i) => (
          <View key={i} style={{ width: cellSize, alignItems: 'center' }}>
            <Text style={calSt.dow}>{d}</Text>
          </View>
        ))}
      </View>
      {/* Week rows */}
      {weeks.map((week, wi) => (
        <View key={wi} style={[calSt.row, { gap: GAP, marginTop: GAP }]}>
          {week.map((day, di) => {
            if (day === null) return <View key={di} style={{ width: cellSize, height: cellSize }} />;
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const slots    = habitDayMap[dateStr] ?? [];
            const isFuture = dateStr > todayStr;
            const isToday  = dateStr === todayStr;
            return (
              <HabitCell
                key={di}
                size={cellSize}
                slots={slots}
                isFuture={isFuture}
                isToday={isToday}
                noHabits={noHabits}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

// ── Dual-axis SVG line chart ────────────────────────────────────────────────────

function DualAxisChart({
  labels, dist, speed, width, height = 220,
}: { labels: string[]; dist: number[]; speed: number[] | null; width: number; height?: number }) {
  const n = dist.length;
  const hasSpeed = speed !== null && speed.length === n && speed.some((s) => s > 0);

  const PAD = { top: 18, right: hasSpeed ? 44 : 12, bottom: 34, left: 44 };
  const plotW = width - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;

  const distMin = Math.min(...dist);
  const distMax = Math.max(...dist);
  const distRange = distMax - distMin || 1;

  const speedMin = hasSpeed ? Math.min(...speed!) : 0;
  const speedMax = hasSpeed ? Math.max(...speed!) : 1;
  const speedRange = speedMax - speedMin || 1;

  const xAt  = (i: number) => PAD.left + (i / Math.max(n - 1, 1)) * plotW;
  const yDist = (v: number) => PAD.top + plotH * (1 - (v - distMin) / distRange);
  const ySpd  = (v: number) => PAD.top + plotH * (1 - (v - speedMin) / speedRange);

  const distPath  = dist.map((v, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${yDist(v).toFixed(1)}`).join(' ');
  const speedPath = hasSpeed
    ? speed!.map((v, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${ySpd(v).toFixed(1)}`).join(' ')
    : '';

  const TICKS = 4;
  const C_DIST  = '#10b981';
  const C_SPEED = '#f59e0b';

  return (
    <Svg width={width} height={height}>
      {/* Grid lines */}
      {Array.from({ length: TICKS + 1 }, (_, i) => {
        const y = PAD.top + (i / TICKS) * plotH;
        return <SvgLine key={i} x1={PAD.left} y1={y} x2={PAD.left + plotW} y2={y} stroke="#f1f5f9" strokeWidth={1} />;
      })}

      {/* Left Y-axis ticks + labels (distance) */}
      {Array.from({ length: TICKS + 1 }, (_, i) => {
        const v   = distMax - (distRange * i) / TICKS;
        const y   = PAD.top + (i / TICKS) * plotH;
        return (
          <SvgText key={i} x={PAD.left - 4} y={y + 4} textAnchor="end" fontSize={9} fill={C_DIST}>
            {v.toFixed(1)}
          </SvgText>
        );
      })}

      {/* Right Y-axis ticks + labels (speed) */}
      {hasSpeed && Array.from({ length: TICKS + 1 }, (_, i) => {
        const v   = speedMax - (speedRange * i) / TICKS;
        const y   = PAD.top + (i / TICKS) * plotH;
        return (
          <SvgText key={i} x={PAD.left + plotW + 4} y={y + 4} textAnchor="start" fontSize={9} fill={C_SPEED}>
            {v.toFixed(1)}
          </SvgText>
        );
      })}

      {/* Distance line */}
      <Path d={distPath} stroke={C_DIST} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />

      {/* Speed line */}
      {hasSpeed && (
        <Path d={speedPath} stroke={C_SPEED} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      )}

      {/* Dots */}
      {dist.map((v, i) => <Circle key={`d${i}`} cx={xAt(i)} cy={yDist(v)} r={3} fill={C_DIST} />)}
      {hasSpeed && speed!.map((v, i) => <Circle key={`s${i}`} cx={xAt(i)} cy={ySpd(v)} r={3} fill={C_SPEED} />)}

      {/* X-axis labels */}
      {labels.map((lbl, i) =>
        lbl ? (
          <SvgText key={i} x={xAt(i)} y={PAD.top + plotH + 20} textAnchor="middle" fontSize={9} fill="#94a3b8">
            {lbl}
          </SvgText>
        ) : null,
      )}

      {/* Axis unit labels */}
      <SvgText x={6} y={PAD.top + plotH / 2 + 3} textAnchor="middle" fontSize={9} fill={C_DIST} rotation={-90} originX={6} originY={PAD.top + plotH / 2}>
        mi
      </SvgText>
      {hasSpeed && (
        <SvgText x={width - 6} y={PAD.top + plotH / 2 + 3} textAnchor="middle" fontSize={9} fill={C_SPEED} rotation={90} originX={width - 6} originY={PAD.top + plotH / 2}>
          mph
        </SvgText>
      )}
    </Svg>
  );
}

// ── DataScreen ────────────────────────────────────────────────────────────────

export function DataScreen() {
  const { user } = useAuth();
  const { width: screenWidth } = useWindowDimensions();

  const [tasks, setTasks]                 = useState<Task[]>([]);
  const [habits, setHabits]               = useState<Habit[]>([]);
  const [habitLogs, setHabitLogs]         = useState<HabitLog[]>([]);
  const [healthMetrics, setHealthMetrics] = useState<HealthMetric[]>([]);
  const [workouts, setWorkouts]           = useState<Workout[]>([]);
  const [selectedExercise, setSelectedExercise] = useState<string | null>(null);
  const [selectedCardioType, setSelectedCardioType] = useState<string>('Running');

  // ── Subscriptions ─────────────────────────────────────────────────────────────
  useEffect(() => { if (!user) return; return subscribeToTasks(user.uid, setTasks); }, [user]);
  useEffect(() => { if (!user) return; return subscribeToHabits(user.uid, setHabits); }, [user]);
  useEffect(() => { if (!user) return; return subscribeToHabitLogs(user.uid, setHabitLogs); }, [user]);
  useEffect(() => { if (!user) return; return subscribeToHealthMetrics(user.uid, setHealthMetrics); }, [user]);
  useEffect(() => { if (!user) return; return subscribeToWorkouts(user.uid, setWorkouts); }, [user]);

  // ── Dimensions ────────────────────────────────────────────────────────────────
  const CARD_MARGIN = 16;
  const CARD_PAD    = 16;
  const chartWidth  = screenWidth - CARD_MARGIN * 2 - CARD_PAD * 2;
  // 3 months side-by-side: per-month width = (chartWidth - 2 gaps of 8) / 3
  const monthWidth  = Math.floor((chartWidth - 16) / 3);
  // 7 cols, 6 gaps of 2px
  const calCellSize = Math.floor((monthWidth - 12) / 7);

  // ── Productivity ──────────────────────────────────────────────────────────────
  const taskBarData = useMemo(() => {
    const today = new Date();
    const labels: string[] = [];
    const data: number[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const ds = toDateStr(d);
      const count = tasks.filter((t) => {
        if (t.status !== 'done' || !t.completedAt) return false;
        try { return toDateStr(tsToDate(t.completedAt)) === ds; } catch { return false; }
      }).length;
      labels.push(i % 2 === 0 ? `${d.getMonth() + 1}/${d.getDate()}` : '');
      data.push(count);
    }
    return { labels, datasets: [{ data }] };
  }, [tasks]);

  const taskStats = useMemo(() => {
    const done = tasks.filter((t) => t.status === 'done').length;
    const todo = tasks.filter((t) => t.status === 'todo').length;
    let streak = 0;
    const today = new Date();
    for (let i = 0; i < 365; i++) {
      const d = new Date(today); d.setDate(d.getDate() - i);
      const ds = toDateStr(d);
      const any = tasks.some((t) => {
        if (t.status !== 'done' || !t.completedAt) return false;
        try { return toDateStr(tsToDate(t.completedAt)) === ds; } catch { return false; }
      });
      if (!any) break;
      streak++;
    }
    return { done, todo, streak };
  }, [tasks]);

  // ── Habits: per-day per-habit completion map ──────────────────────────────────
  const habitDayMap = useMemo<HabitDayMap>(() => {
    const map: HabitDayMap = {};
    if (habits.length === 0) return map;

    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth() - 2, 1);

    // Pre-process for O(n) lookups
    const workoutsByDate: Record<string, string[]> = {};
    workouts.forEach((w) => {
      try {
        const ds = toDateStr(tsToDate(w.date));
        (workoutsByDate[ds] ??= []).push(w.type);
      } catch {}
    });

    const completedLogKeys = new Set<string>(); // `${habitId}:${dateStr}`
    habitLogs.forEach((l) => {
      try {
        if (l.completed) completedLogKeys.add(`${l.habitId}:${toDateStr(tsToDate(l.date))}`);
      } catch {}
    });

    for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
      const ds = toDateStr(new Date(d));
      map[ds] = habits.map((habit, idx) => {
        const color = HABIT_COLORS[idx % HABIT_COLORS.length];
        let completed = false;
        if (habit.type === 'linked_workout') {
          completed = (workoutsByDate[ds] ?? []).includes(habit.linkedWorkoutType as string);
        } else {
          completed = completedLogKeys.has(`${habit.id}:${ds}`);
        }
        return { color, completed };
      });
    }
    return map;
  }, [habits, habitLogs, workouts]);

  const calendarMonths = useMemo(() => {
    const t = new Date();
    return [
      new Date(t.getFullYear(), t.getMonth() - 2, 1),
      new Date(t.getFullYear(), t.getMonth() - 1, 1),
      new Date(t.getFullYear(), t.getMonth(), 1),
    ];
  }, []);

  const todayStr = toDateStr(new Date());

  // Habit legend — one chip per habit
  const habitLegendItems = useMemo(
    () => habits.map((h, i) => ({ name: h.name, color: HABIT_COLORS[i % HABIT_COLORS.length] })),
    [habits],
  );

  // ── Weight ────────────────────────────────────────────────────────────────────
  const weightChartData = useMemo(() => {
    const pts = healthMetrics
      .filter((m) => m.weight > 0)
      .map((m) => ({ date: tsToDate(m.date), w: m.weight }))
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .slice(-60);
    if (pts.length < 2) return null;
    const step = Math.ceil(pts.length / 6);
    const labels  = pts.map((p, i) => i % step === 0 ? `${p.date.getMonth() + 1}/${p.date.getDate()}` : '');
    const weights  = pts.map((p) => p.w);
    const trend    = trendLineValues(weights);
    const current  = weights[weights.length - 1];
    const change   = Math.round((current - weights[0]) * 10) / 10;
    return {
      labels,
      datasets: [
        { data: weights, color: (o: number) => `rgba(99, 102, 241, ${o})`, strokeWidth: 2 },
        { data: trend,   color: (o: number) => `rgba(239, 68, 68, ${o * 0.7})`, strokeWidth: 2, withDots: false },
      ],
      legend: ['Weight (lbs)', 'Trend'],
      current,
      change,
    };
  }, [healthMetrics]);

  // ── Cardio — available types + filtered chart data ────────────────────────────
  const availableCardioTypes = useMemo(() => {
    const types = new Set(
      workouts.filter((w) => w.type === 'cardio' && w.name).map((w) => w.name),
    );
    return Array.from(types).sort();
  }, [workouts]);

  // Auto-select first available type when list changes
  useEffect(() => {
    if (availableCardioTypes.length > 0 && !availableCardioTypes.includes(selectedCardioType)) {
      setSelectedCardioType(availableCardioTypes[0]);
    }
  }, [availableCardioTypes]);

  const cardioProgressData = useMemo(() => {
    const pts = workouts
      .filter((w) => w.type === 'cardio' && w.name === selectedCardioType && (w.cardioData?.distance ?? 0) > 0)
      .map((w) => ({
        date:  tsToDate(w.date),
        dist:  w.cardioData!.distance,
        speed: w.cardioData!.speed ?? 0,
      }))
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .slice(-30);
    if (pts.length < 2) return null;
    const step = Math.ceil(pts.length / 6);
    const labels = pts.map((p, i) => i % step === 0 ? `${p.date.getMonth() + 1}/${p.date.getDate()}` : '');
    const dist   = pts.map((p) => Math.round(p.dist  * 10) / 10);
    const speed  = pts.some((p) => p.speed > 0) ? pts.map((p) => Math.round(p.speed * 10) / 10) : null;
    const totalDist = Math.round(dist.reduce((s, v) => s + v, 0) * 10) / 10;
    return { labels, dist, speed, sessions: pts.length, totalDist };
  }, [workouts, selectedCardioType]);

  // ── Strength — all exercises with per-exercise time-series ───────────────────
  const strengthExercisesData = useMemo(() => {
    const sWorkouts = workouts
      .filter((w) => w.type === 'strength' && w.strengthData?.length)
      .sort((a, b) => tsToDate(a.date).getTime() - tsToDate(b.date).getTime());
    if (!sWorkouts.length) return null;

    // Build per-exercise sessions
    const sessionMap: Record<string, { date: Date; maxW: number }[]> = {};
    sWorkouts.forEach((w) => {
      const d = tsToDate(w.date);
      const ds = toDateStr(d);
      w.strengthData?.forEach((ex) => {
        const maxW = Math.max(...ex.sets.map((s) => s.weight), 0);
        const list = (sessionMap[ex.exerciseName] ??= []);
        const existing = list.find((e) => toDateStr(e.date) === ds);
        if (existing) existing.maxW = Math.max(existing.maxW, maxW);
        else list.push({ date: d, maxW });
      });
    });

    // Build chart-ready data for exercises with >= 2 sessions
    const chartData: Record<string, { labels: string[]; data: number[]; latest: number; change: number }> = {};
    const sortedNames = Object.entries(sessionMap)
      .sort(([, a], [, b]) => b.length - a.length)
      .filter(([, sessions]) => sessions.length >= 2)
      .map(([name, sessions]) => {
        const step    = Math.ceil(sessions.length / 6);
        const labels  = sessions.map((s, i) => i % step === 0 ? `${s.date.getMonth() + 1}/${s.date.getDate()}` : '');
        const data    = sessions.map((s) => s.maxW);
        const latest  = data[data.length - 1];
        const change  = Math.round((latest - data[0]) * 10) / 10;
        chartData[name] = { labels, data, latest, change };
        return name;
      });

    if (sortedNames.length === 0) return null;
    return { chartData, sortedNames };
  }, [workouts]);

  // Keep selectedExercise in sync when data loads
  useEffect(() => {
    if (strengthExercisesData && !strengthExercisesData.sortedNames.includes(selectedExercise ?? '')) {
      setSelectedExercise(strengthExercisesData.sortedNames[0]);
    }
  }, [strengthExercisesData]);

  const selectedExerciseChartData = selectedExercise && strengthExercisesData
    ? strengthExercisesData.chartData[selectedExercise] ?? null
    : null;

  // ── Chart configs ─────────────────────────────────────────────────────────────
  const baseConfig = {
    backgroundColor: '#ffffff',
    backgroundGradientFrom: '#ffffff',
    backgroundGradientTo: '#ffffff',
    decimalPlaces: 1,
    color: (o = 1) => `rgba(99, 102, 241, ${o})`,
    labelColor: (o = 1) => `rgba(100, 116, 139, ${o})`,
    propsForDots: { r: '3', strokeWidth: '1.5', stroke: '#6366f1' },
    propsForBackgroundLines: { strokeDasharray: '', stroke: '#f1f5f9', strokeWidth: 1 },
  };

  const barConfig = {
    ...baseConfig,
    decimalPlaces: 0,
    fillShadowGradient: '#6366f1',
    fillShadowGradientOpacity: 1,
  };

  const strengthConfig = {
    ...baseConfig,
    color: (o = 1) => `rgba(245, 158, 11, ${o})`,
    propsForDots: { r: '3', strokeWidth: '1.5', stroke: '#f59e0b' },
  };

  const cstyle = { borderRadius: 12, marginLeft: -12 };
  const cw     = chartWidth + 16;

  // ── Render ────────────────────────────────────────────────────────────────────

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

      {/* ── Productivity ─────────────────────────────────── */}
      <SectionCard title="Productivity" icon={<CheckCircle2 size={16} color="#6366f1" />}>
        <View style={styles.statRow}>
          <StatChip label="Completed" value={taskStats.done} />
          <StatChip label="Remaining" value={taskStats.todo} />
          <StatChip label="Day Streak" value={`${taskStats.streak} 🔥`} />
        </View>
        {tasks.length === 0 ? (
          <EmptyState message="No tasks yet. Start adding tasks to track your productivity." />
        ) : (
          <View style={styles.chartWrap}>
            <Text style={styles.chartLabel}>Tasks completed · last 14 days</Text>
            <BarChart
              data={taskBarData} width={cw} height={180}
              chartConfig={barConfig} style={cstyle}
              fromZero showBarTops={false} withInnerLines={false}
              showValuesOnTopOfBars={false} withHorizontalLabels={false}
              flatColor yAxisLabel="" yAxisSuffix=""
            />
          </View>
        )}
      </SectionCard>

      {/* ── Habits calendar ───────────────────────────────── */}
      <SectionCard title="Habits" icon={<Calendar size={16} color="#6366f1" />}>
        {habits.length === 0 ? (
          <EmptyState message="No habits yet. Add habits to visualise your streaks here." />
        ) : (
          <>
            {/* Habit colour legend */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {habitLegendItems.map((item) => (
                  <View key={item.name} style={lgnd.item}>
                    <View style={[lgnd.swatch, { backgroundColor: item.color }]} />
                    <Text style={lgnd.label} numberOfLines={1}>{item.name}</Text>
                  </View>
                ))}
              </View>
            </ScrollView>

            {/* 3 months in same row */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {calendarMonths.map((m, i) => (
                <MonthCalendar
                  key={i}
                  monthStart={m}
                  cellSize={calCellSize}
                  habitDayMap={habitDayMap}
                  todayStr={todayStr}
                  noHabits={habits.length === 0}
                />
              ))}
            </View>

            {/* "No data" note */}
            <Text style={styles.calNote}>Grey = no data · strips = one per habit</Text>
          </>
        )}
      </SectionCard>

      {/* ── Weight ───────────────────────────────────────── */}
      <SectionCard title="Weight" icon={<Activity size={16} color="#6366f1" />}>
        {!weightChartData ? (
          <EmptyState message="Log your weight to track progress over time." />
        ) : (
          <>
            <View style={styles.statRow}>
              <StatChip label="Current" value={`${weightChartData.current} lbs`} />
              <StatChip
                label="Change"
                value={`${weightChartData.change >= 0 ? '+' : ''}${weightChartData.change} lbs`}
              />
            </View>
            <View style={styles.chartWrap}>
              <Text style={styles.chartLabel}>Weight over time — red = trend</Text>
              <LineChart
                data={{ labels: weightChartData.labels, datasets: weightChartData.datasets, legend: weightChartData.legend }}
                width={cw} height={200}
                chartConfig={baseConfig} style={cstyle}
                bezier withInnerLines={false} withShadow={false}
              />
            </View>
          </>
        )}
      </SectionCard>

      {/* ── Cardio progress (dual-axis) ────────────────────── */}
      {availableCardioTypes.length > 0 && (
        <SectionCard title={`${selectedCardioType} Progress`} icon={<Bike size={16} color="#6366f1" />}>
          {/* Cardio type selector */}
          {availableCardioTypes.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', gap: 8, paddingVertical: 2 }}>
                {availableCardioTypes.map((type) => (
                  <TouchableOpacity
                    key={type}
                    style={[chip.selector, selectedCardioType === type && chip.selectorActive]}
                    onPress={() => setSelectedCardioType(type)}
                  >
                    <Text style={[chip.selectorText, selectedCardioType === type && chip.selectorTextActive]}>
                      {type}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          )}

          {cardioProgressData ? (
            <>
              <View style={styles.statRow}>
                <StatChip label="Sessions" value={cardioProgressData.sessions} />
                <StatChip label="Total dist." value={`${cardioProgressData.totalDist} mi`} />
              </View>
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
                <View style={lgnd.item}>
                  <View style={[lgnd.swatch, { backgroundColor: '#10b981' }]} />
                  <Text style={lgnd.label}>Distance (mi)</Text>
                </View>
                {cardioProgressData.speed && (
                  <View style={lgnd.item}>
                    <View style={[lgnd.swatch, { backgroundColor: '#f59e0b' }]} />
                    <Text style={lgnd.label}>Speed (mph)</Text>
                  </View>
                )}
              </View>
              <DualAxisChart
                labels={cardioProgressData.labels}
                dist={cardioProgressData.dist}
                speed={cardioProgressData.speed}
                width={chartWidth}
              />
            </>
          ) : (
            <EmptyState message={`Log at least 2 ${selectedCardioType} sessions with distance to see progress.`} />
          )}
        </SectionCard>
      )}

      {/* ── Strength ─────────────────────────────────────── */}
      {strengthExercisesData && (
        <SectionCard title="Strength" icon={<Dumbbell size={16} color="#6366f1" />}>
          {/* Exercise selector */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {strengthExercisesData.sortedNames.map((name) => (
                <TouchableOpacity
                  key={name}
                  style={[exChip.btn, selectedExercise === name && exChip.btnActive]}
                  onPress={() => setSelectedExercise(name)}
                  activeOpacity={0.7}
                >
                  <Text style={[exChip.txt, selectedExercise === name && exChip.txtActive]}>
                    {name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          {selectedExerciseChartData ? (
            <>
              <View style={styles.statRow}>
                <StatChip label="Latest max" value={`${selectedExerciseChartData.latest} lbs`} />
                <StatChip
                  label="Progress"
                  value={`${selectedExerciseChartData.change >= 0 ? '+' : ''}${selectedExerciseChartData.change} lbs`}
                />
              </View>
              <View style={styles.chartWrap}>
                <Text style={styles.chartLabel}>Max weight per session (lbs)</Text>
                <LineChart
                  data={{
                    labels: selectedExerciseChartData.labels,
                    datasets: [{ data: selectedExerciseChartData.data }],
                  }}
                  width={cw} height={190}
                  chartConfig={strengthConfig} style={cstyle}
                  bezier withInnerLines={false} withShadow={false}
                />
              </View>
            </>
          ) : (
            <EmptyState message="Select an exercise above to view progress." />
          )}
        </SectionCard>
      )}

    </ScrollView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const SLATE_900 = '#0f172a';
const SLATE_500 = '#64748b';
const SLATE_400 = '#94a3b8';
const SLATE_200 = '#e2e8f0';

const cardShadow = Platform.OS === 'ios'
  ? { shadowColor: SLATE_900, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 10 }
  : { elevation: 3 };

const styles = StyleSheet.create({
  root:    { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 40, gap: 14 },
  statRow: { flexDirection: 'row', gap: 10, marginBottom: 14, flexWrap: 'wrap' },
  chartWrap:  { overflow: 'hidden' },
  chartLabel: { fontSize: 11, color: SLATE_400, fontWeight: '600', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  calNote:    { fontSize: 10, color: SLATE_400, marginTop: 8, textAlign: 'center' },
});

const card = StyleSheet.create({
  wrap:       { backgroundColor: '#fff', borderRadius: 18, padding: 16, ...cardShadow },
  header:     { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  iconCircle: { width: 30, height: 30, borderRadius: 10, backgroundColor: '#ede9fe', alignItems: 'center', justifyContent: 'center' },
  title:      { fontSize: 16, fontWeight: '700', color: SLATE_900 },
});

const chip = StyleSheet.create({
  wrap: { paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#f8fafc', borderRadius: 10, borderWidth: 1, borderColor: SLATE_200, alignItems: 'center' },
  val:  { fontSize: 16, fontWeight: '700', color: SLATE_900 },
  lbl:  { fontSize: 10, color: SLATE_400, fontWeight: '600', marginTop: 1, textTransform: 'uppercase', letterSpacing: 0.4 },
  selector:         { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1.5, borderColor: SLATE_200, backgroundColor: '#f8fafc' },
  selectorActive:   { backgroundColor: '#6366f1', borderColor: '#6366f1' },
  selectorText:     { fontSize: 13, fontWeight: '600', color: SLATE_400 },
  selectorTextActive: { color: '#fff' },
});

const empt = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: 32, gap: 10 },
  txt:  { fontSize: 13, color: SLATE_400, textAlign: 'center', maxWidth: 240 },
});

const calSt = StyleSheet.create({
  monthName: { fontSize: 10, fontWeight: '700', color: SLATE_500, marginBottom: 4, textAlign: 'center' },
  row:       { flexDirection: 'row' },
  dow:       { fontSize: 7, fontWeight: '700', color: SLATE_400, textAlign: 'center', textTransform: 'uppercase' },
  cell:      { borderRadius: 3, alignItems: 'center', justifyContent: 'center' },
});

const lgnd = StyleSheet.create({
  item:  { flexDirection: 'row', alignItems: 'center', gap: 5 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  label: { fontSize: 11, color: SLATE_500, fontWeight: '600' },
});

const exChip = StyleSheet.create({
  btn:       { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1.5, borderColor: SLATE_200, backgroundColor: '#f8fafc' },
  btnActive: { backgroundColor: '#f59e0b', borderColor: '#f59e0b' },
  txt:       { fontSize: 12, fontWeight: '600', color: SLATE_500 },
  txtActive: { color: '#fff' },
});
