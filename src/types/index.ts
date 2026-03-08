import { Timestamp } from 'firebase/firestore';

// ---------------------------------------------------------------------------
// User Profile  —  users/{userId}
// ---------------------------------------------------------------------------
export interface UserProfile {
  email: string;
  targetWeight?: number;
  stepsGoal?: number;
  activeCaloriesGoal?: number;
  pomodoroPreference: number; // default 25 (minutes)
  createdAt: Timestamp;
}

// ---------------------------------------------------------------------------
// Tasks  —  users/{userId}/tasks/{id}
// ---------------------------------------------------------------------------
export type TaskStatus = 'todo' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';
export type RecurringInterval = 'none' | 'daily' | 'weekly' | 'monthly';

export interface Task {
  id: string;
  title: string;
  description: string;
  category: string | string[];
  status: TaskStatus;
  priority: TaskPriority;
  createdAt?: Timestamp;
  dueDate?: Timestamp;
  completedAt?: Timestamp;
  pomodoroCount: number;
  recurring?: RecurringInterval;
}

// ---------------------------------------------------------------------------
// Pomodoro Sessions  —  users/{userId}/pomodoro_sessions/{id}
// ---------------------------------------------------------------------------
export interface PomodoroSession {
  id: string;
  taskId?: string; // optional link to a specific task
  durationMinutes: number;
  completedAt: Timestamp;
}

// ---------------------------------------------------------------------------
// Workouts  —  users/{userId}/workouts/{id}
// ---------------------------------------------------------------------------
export type WorkoutType = 'strength' | 'cardio';

export interface CardioData {
  distance: number;
  time: number;
  speed: number;
  calories: number;
}

export interface ExerciseSet {
  reps: number;
  weight: number;
}

export interface StrengthExercise {
  exerciseName: string;
  muscleGroup: string;
  sets: ExerciseSet[];
}

export interface Workout {
  id: string;
  date: Timestamp;
  type: WorkoutType;
  name: string; // e.g. "Push Day", "Morning Run"
  cardioData?: CardioData;
  strengthData?: StrengthExercise[];
}

// ---------------------------------------------------------------------------
// Health Metrics  —  users/{userId}/health_metrics/{id}
// ---------------------------------------------------------------------------
export interface FoodLog {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface HealthMetric {
  id: string;
  date: Timestamp;
  weight: number;
  steps?: number;
  activeCalories?: number;
  foodLog?: FoodLog;
}

// ---------------------------------------------------------------------------
// Habits  —  users/{userId}/habits/{id}
// ---------------------------------------------------------------------------
export type HabitType = 'boolean' | 'linked_workout';

export interface Habit {
  id: string;
  name: string;
  type: HabitType;
  linkedWorkoutType?: string; // e.g. 'strength' | 'cardio'
  createdAt: Timestamp;
}

// ---------------------------------------------------------------------------
// Habit Logs  —  users/{userId}/habit_logs/{id}
// ---------------------------------------------------------------------------
export interface HabitLog {
  id: string;
  habitId: string;
  date: Timestamp; // start of day
  completed: boolean;
}

// ---------------------------------------------------------------------------
// Work Links  —  users/{userId}/links/{id}
// ---------------------------------------------------------------------------
export interface WorkLink {
  id: string;
  title: string;
  url: string;
  description: string;
  tags: string[];
  icon: string; // emoji character
  parentId: string | null; // null = root tile; string = inside a folder tile
  isFolder?: boolean; // true = folder tile (url empty, contains children)
  sectionId?: string | null; // null = unsectioned (only meaningful for root tiles)
}

// ---------------------------------------------------------------------------
// Link Sections  —  users/{userId}/link_sections/{id}
// ---------------------------------------------------------------------------
export interface LinkSection {
  id: string;
  name: string;
  order: number;
}

// ---------------------------------------------------------------------------
// Drawing Strokes  —  users/{userId}/strokes/{id}
// ---------------------------------------------------------------------------
export interface DrawingStroke {
  id: string;
  d: string;           // SVG path string (e.g. "M10,20 L30,40")
  color: string;
  strokeWidth: number;
  createdAt: Timestamp;
}

// ---------------------------------------------------------------------------
// Sticky Notes  —  users/{userId}/notes/{id}
// ---------------------------------------------------------------------------
export interface StickyNote {
  id: string;
  text: string;
  color: string; // 'yellow' | 'pink' | 'green' | 'blue' | 'purple' | 'orange'
  x: number;
  y: number;
  groupId?: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
