export type LoadUnit =
  | 'placas'
  | 'kg_per_dumbbell'
  | 'kg_total'
  | 'bodyweight';

export type ShoulderStatus = 'good' | 'mild_fatigue' | 'pain';

export type AppTab = 'today' | 'workouts' | 'guide' | 'history';

export interface PlanBExercise {
  name: string;
  muscles: string;
  loadUnit: LoadUnit;
  equipmentPratique: string;
  howTo: string;
  beginnerTip: string;
  youtubeVideoId?: string;
  videoSearchQuery: string;
}

export interface ExerciseDefinition {
  id: string;
  order: number;
  block: string;
  name: string;
  muscles: string;
  sets: number;
  repsLabel: string;
  repMin: number;
  repMax: number;
  unilateral: boolean;
  timed: boolean;
  restSeconds: number;
  loadUnit: LoadUnit;
  isUpgrade?: boolean;
  image?: string;
  youtubeVideoId?: string;
  videoSearchQuery: string;
  equipmentPratique: string;
  howTo: string;
  beginnerTip: string;
  poolTransfer?: string;
  planB?: PlanBExercise;
}

export interface WorkoutTemplate {
  id: string;
  code: string;
  title: string;
  shortTitle: string;
  themeColor: string;
  estimatedMinutes: number;
  poolFocus?: string;
  muscleTags: string[];
  infographicImage?: string;
  optionalWarmupNote?: string;
  activeInRotation: boolean;
  isDefault?: boolean;
  exercises: ExerciseDefinition[];
  updatedAt: string;
}

export interface SetLog {
  setNumber: number;
  weight: number | null;
  loadUnit: LoadUnit;
  reps: number | null;
  durationSeconds?: number | null;
  leftDone?: boolean;
  rightDone?: boolean;
  completed: boolean;
  completedAt?: string;
}

export interface SessionExerciseEntry {
  exerciseId: string;
  exerciseName: string;
  usedPlanB: boolean;
  planBName?: string;
  historyKey: string;
  orderCompleted?: number;
  skipped: boolean;
  note?: string;
  sets: SetLog[];
}

export interface RestTimerState {
  endsAt: number;
  totalSeconds: number;
  exerciseId: string;
}

export interface WorkoutSession {
  id: string;
  workoutId: string;
  workoutCode: string;
  workoutTitle: string;
  workoutThemeColor: string;
  status: 'in_progress' | 'completed' | 'abandoned';
  startedAt: string;
  finishedAt?: string;
  durationSeconds?: number;
  swimTomorrow: boolean;
  shoulderStatus?: ShoulderStatus;
  notes?: string;
  currentExerciseId?: string;
  restTimer?: RestTimerState | null;
  entries: SessionExerciseEntry[];
}

export interface SwimLog {
  date: string; // YYYY-MM-DD (local)
  swam: boolean;
  note?: string;
}

export interface UserSettings {
  id: 'singleton';
  theme: 'light' | 'dark' | 'system';
  keepScreenOn: boolean;
  vibrationEnabled: boolean;
  soundEnabled: boolean;
  programStartDate: string; // YYYY-MM-DD
  planVersion?: string; // Tracks bundled default workout_plan.json updates
  videoOverrides: Record<string, string>; // key (exerciseId or exerciseId::planB) -> youtubeVideoId
}

export interface GoldenRule {
  id: string;
  title: string;
  summary: string;
}

export interface WeeklyTemplateDay {
  day: string;
  type: 'pool' | 'gym_a' | 'gym_b' | 'rest';
  label: string;
  focus: string;
}

export interface ProgressionStep {
  week: string;
  goal: string;
  guidance: string;
}

export interface ExerciseHistoryPoint {
  sessionId: string;
  date: string;
  workoutCode: string;
  usedPlanB: boolean;
  exerciseName: string;
  loadUnit: LoadUnit;
  sets: SetLog[];
  topWeight: number | null;
  bestDuration: number | null;
  repsList: number[];
  note?: string;
  shoulderStatus?: ShoulderStatus;
}

export interface ExerciseSummary {
  historyKey: string;
  totalSessions: number;
  lastPoint: ExerciseHistoryPoint | null;
  prWeight: number | null;
  prDuration: number | null;
  progressionMessage: string | null;
  suggestedWeight: number | null;
  blockedByShoulder: boolean;
}

export interface BackupPayload {
  schemaVersion: 1;
  app: 'SwimLift Pratique';
  exportedAt: string;
  workouts: WorkoutTemplate[];
  sessions: WorkoutSession[];
  swimLogs: SwimLog[];
  settings: UserSettings;
}
