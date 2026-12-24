import { PROGRESSION_PLAN } from '../data/defaultPlan';
import type {
  ExerciseDefinition,
  ExerciseHistoryPoint,
  ExerciseSummary,
  LoadUnit,
  ProgressionStep,
  SessionExerciseEntry,
  SetLog,
  ShoulderStatus,
  WorkoutSession,
  WorkoutTemplate,
} from '../types';

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDateShortPt(isoOrDate: string): string {
  const d = isoOrDate.length === 10 ? new Date(`${isoOrDate}T12:00:00`) : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

export function formatDateFullPt(isoOrDate: string): string {
  const d = isoOrDate.length === 10 ? new Date(`${isoOrDate}T12:00:00`) : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return d.toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  });
}

export function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getLoadUnitLabel(unit: LoadUnit): string {
  switch (unit) {
    case 'placas':
      return 'placas';
    case 'kg_per_dumbbell':
      return 'kg (cada halter)';
    case 'kg_total':
      return 'kg (total)';
    case 'bodyweight':
      return 'peso corporal';
  }
}

export function getLoadUnitShort(unit: LoadUnit): string {
  switch (unit) {
    case 'placas':
      return 'placas';
    case 'kg_per_dumbbell':
      return 'kg/h';
    case 'kg_total':
      return 'kg';
    case 'bodyweight':
      return 'corp.';
  }
}

export function getLoadStep(unit: LoadUnit): number {
  switch (unit) {
    case 'placas':
      return 1;
    case 'kg_per_dumbbell':
      return 1;
    case 'kg_total':
      return 5;
    case 'bodyweight':
      return 2;
  }
}

export function formatWeightDisplay(weight: number | null, unit: LoadUnit): string {
  if (unit === 'bodyweight') {
    if (weight !== null && weight > 0) return `Corporal + ${weight} kg`;
    return 'Peso corporal';
  }
  if (weight === null) return '—';
  if (unit === 'placas') return `${weight} ${weight === 1 ? 'placa' : 'placas'}`;
  if (unit === 'kg_per_dumbbell') return `${weight} kg/halter`;
  return `${weight} kg`;
}

export function getHistoryKey(exerciseId: string, usedPlanB: boolean): string {
  return `${exerciseId}::${usedPlanB ? 'planB' : 'main'}`;
}

export function getExerciseHistory(
  completedSessions: WorkoutSession[],
  historyKey: string
): ExerciseHistoryPoint[] {
  const points: ExerciseHistoryPoint[] = [];

  const sorted = [...completedSessions]
    .filter((s) => s.status === 'completed')
    .sort((a, b) => new Date(b.finishedAt ?? b.startedAt).getTime() - new Date(a.finishedAt ?? a.startedAt).getTime());

  for (const session of sorted) {
    const entry = session.entries.find((e) => e.historyKey === historyKey);
    if (!entry) continue;
    const doneSets = entry.sets.filter((s) => s.completed);
    if (doneSets.length === 0) continue;

    const weights = doneSets.map((s) => s.weight).filter((w): w is number => w !== null && w > 0);
    const durations = doneSets
      .map((s) => s.durationSeconds)
      .filter((d): d is number => d !== null && d !== undefined && d > 0);
    const repsList = doneSets
      .map((s) => s.reps)
      .filter((r): r is number => r !== null && r !== undefined);

    points.push({
      sessionId: session.id,
      date: session.finishedAt ?? session.startedAt,
      workoutCode: session.workoutCode,
      usedPlanB: entry.usedPlanB,
      exerciseName: entry.usedPlanB && entry.planBName ? entry.planBName : entry.exerciseName,
      loadUnit: doneSets[0].loadUnit,
      sets: doneSets,
      topWeight: weights.length > 0 ? Math.max(...weights) : null,
      bestDuration: durations.length > 0 ? Math.max(...durations) : null,
      repsList,
      note: entry.note,
      shoulderStatus: session.shoulderStatus,
    });
  }

  return points;
}

export function getLastShoulderStatus(completedSessions: WorkoutSession[]): ShoulderStatus | undefined {
  const sorted = [...completedSessions]
    .filter((s) => s.status === 'completed' && s.shoulderStatus)
    .sort((a, b) => new Date(b.finishedAt ?? b.startedAt).getTime() - new Date(a.finishedAt ?? a.startedAt).getTime());
  return sorted[0]?.shoulderStatus;
}

export function getExerciseSummary(
  completedSessions: WorkoutSession[],
  exercise: ExerciseDefinition,
  usedPlanB: boolean
): ExerciseSummary {
  const historyKey = getHistoryKey(exercise.id, usedPlanB);
  const points = getExerciseHistory(completedSessions, historyKey);
  const lastPoint = points[0] ?? null;

  const allWeights = points
    .map((p) => p.topWeight)
    .filter((w): w is number => w !== null && w > 0);
  const allDurations = points
    .map((p) => p.bestDuration)
    .filter((d): d is number => d !== null && d > 0);

  const prWeight = allWeights.length > 0 ? Math.max(...allWeights) : null;
  const prDuration = allDurations.length > 0 ? Math.max(...allDurations) : null;

  const activeUnit: LoadUnit =
    usedPlanB && exercise.planB ? exercise.planB.loadUnit : exercise.loadUnit;
  const lastShoulder = getLastShoulderStatus(completedSessions);
  const isUpperOrShoulder =
    /ombro|manguito|peito|dorsa|costa|tr[ií]ceps|esc[aá]pula|bra[çc]o|puxada|supino|remada|face pull|pulldown/i.test(
      `${exercise.block} ${exercise.muscles} ${exercise.name}`
    );

  let progressionMessage: string | null = null;
  let suggestedWeight: number | null = null;
  let blockedByShoulder = false;

  if (points.length >= 2) {
    const [latest, previous] = points;

    if (exercise.timed) {
      const latestHit =
        latest.sets.length >= exercise.sets &&
        latest.sets.every((s) => (s.durationSeconds ?? 0) >= exercise.repMax);
      const prevHit =
        previous.sets.length >= exercise.sets &&
        previous.sets.every((s) => (s.durationSeconds ?? 0) >= exercise.repMax);
      if (latestHit && prevHit) {
        progressionMessage = `Meta de ${exercise.repMax}s batida 2x seguidas! Tente avançar +5s mantendo a lombar firme.`;
      }
    } else if (activeUnit !== 'bodyweight' && latest.topWeight !== null && previous.topWeight !== null) {
      const latestHit =
        latest.sets.length >= exercise.sets &&
        latest.sets.every((s) => (s.reps ?? 0) >= exercise.repMax);
      const prevHit =
        previous.sets.length >= exercise.sets &&
        previous.sets.every((s) => (s.reps ?? 0) >= exercise.repMax);
      const sameOrHigherLoad = latest.topWeight >= previous.topWeight;

      if (latestHit && prevHit && sameOrHigherLoad) {
        if (lastShoulder === 'pain' && isUpperOrShoulder) {
          blockedByShoulder = true;
          progressionMessage =
            'Último check-in indicou incômodo no ombro — mantenha a carga hoje com foco total em controle.';
        } else {
          const step = getLoadStep(activeUnit);
          suggestedWeight = latest.topWeight + step;
          progressionMessage = `Teto de ${exercise.repMax} reps batido 2x seguidas! Sugestão hoje: testar ${formatWeightDisplay(
            suggestedWeight,
            activeUnit
          )}.`;
        }
      }
    }
  }

  return {
    historyKey,
    totalSessions: points.length,
    lastPoint,
    prWeight,
    prDuration,
    progressionMessage,
    suggestedWeight,
    blockedByShoulder,
  };
}

export function buildPrefilledSets(
  exercise: ExerciseDefinition,
  usedPlanB: boolean,
  completedSessions: WorkoutSession[]
): SetLog[] {
  const summary = getExerciseSummary(completedSessions, exercise, usedPlanB);
  const loadUnit: LoadUnit =
    usedPlanB && exercise.planB ? exercise.planB.loadUnit : exercise.loadUnit;
  const lastSets = summary.lastPoint?.sets ?? [];

  const defaultWeight =
    summary.lastPoint?.topWeight ?? (loadUnit === 'bodyweight' ? null : null);

  return Array.from({ length: exercise.sets }, (_, idx) => {
    const prevSet = lastSets[idx] ?? lastSets[lastSets.length - 1];
    return {
      setNumber: idx + 1,
      weight: prevSet?.weight ?? defaultWeight,
      loadUnit,
      reps: exercise.timed ? null : prevSet?.reps ?? exercise.repMin,
      durationSeconds: exercise.timed
        ? prevSet?.durationSeconds ?? exercise.repMin
        : undefined,
      leftDone: exercise.unilateral ? false : undefined,
      rightDone: exercise.unilateral ? false : undefined,
      completed: false,
    };
  });
}

export function createNewSession(
  workout: WorkoutTemplate,
  completedSessions: WorkoutSession[],
  swimTomorrow: boolean
): WorkoutSession {
  const sortedExercises = [...workout.exercises].sort((a, b) => a.order - b.order);
  const entries: SessionExerciseEntry[] = sortedExercises.map((ex) => ({
    exerciseId: ex.id,
    exerciseName: ex.name,
    usedPlanB: false,
    historyKey: getHistoryKey(ex.id, false),
    skipped: false,
    sets: buildPrefilledSets(ex, false, completedSessions),
  }));

  return {
    id: `sess_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    workoutId: workout.id,
    workoutCode: workout.code,
    workoutTitle: workout.title,
    workoutThemeColor: workout.themeColor,
    status: 'in_progress',
    startedAt: new Date().toISOString(),
    swimTomorrow,
    currentExerciseId: sortedExercises[0]?.id,
    restTimer: null,
    entries,
  };
}

export function getSuggestedNextWorkout(
  workouts: WorkoutTemplate[],
  completedSessions: WorkoutSession[]
): {
  workout: WorkoutTemplate | null;
  lastSession: WorkoutSession | null;
  hoursSinceLast: number | null;
  isRecovered48h: boolean;
} {
  const activeWorkouts = workouts.filter((w) => w.activeInRotation);
  const pool = activeWorkouts.length > 0 ? activeWorkouts : workouts;
  if (pool.length === 0) {
    return { workout: null, lastSession: null, hoursSinceLast: null, isRecovered48h: true };
  }

  const completed = [...completedSessions]
    .filter((s) => s.status === 'completed')
    .sort((a, b) => new Date(b.finishedAt ?? b.startedAt).getTime() - new Date(a.finishedAt ?? a.startedAt).getTime());

  const lastSession = completed[0] ?? null;
  if (!lastSession) {
    return { workout: pool[0], lastSession: null, hoursSinceLast: null, isRecovered48h: true };
  }

  const lastTime = new Date(lastSession.finishedAt ?? lastSession.startedAt).getTime();
  const hoursSinceLast = Math.max(0, (Date.now() - lastTime) / (1000 * 60 * 60));
  const isRecovered48h = hoursSinceLast >= 48;

  const lastIdx = pool.findIndex((w) => w.id === lastSession.workoutId);
  const nextWorkout = lastIdx >= 0 ? pool[(lastIdx + 1) % pool.length] : pool[0];

  return {
    workout: nextWorkout,
    lastSession,
    hoursSinceLast,
    isRecovered48h,
  };
}

export function getProgramWeekInfo(programStartDate: string): {
  weekNumber: number;
  step: ProgressionStep;
} {
  const start = new Date(`${programStartDate}T00:00:00`);
  const diffDays = Number.isNaN(start.getTime())
    ? 0
    : Math.max(0, Math.floor((Date.now() - start.getTime()) / (1000 * 60 * 60 * 24)));
  const weekNumber = Math.floor(diffDays / 7) + 1;
  const idx = Math.min(weekNumber - 1, PROGRESSION_PLAN.length - 1);
  return {
    weekNumber,
    step: PROGRESSION_PLAN[idx],
  };
}

export function getCurrentWeekDates(): { dateKey: string; dayShort: string; dayNumber: number; isToday: boolean }[] {
  const today = new Date();
  const todayKey = getLocalDateKey(today);
  // Monday-based week (SEG .. DOM)
  const dayOfWeek = today.getDay(); // 0=Sun, 1=Mon..6=Sat
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(today);
  monday.setDate(today.getDate() + diffToMonday);

  const labels = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB', 'DOM'];
  return labels.map((dayShort, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    const dateKey = getLocalDateKey(d);
    return {
      dateKey,
      dayShort,
      dayNumber: d.getDate(),
      isToday: dateKey === todayKey,
    };
  });
}

export function summarizeLastPointInline(point: ExerciseHistoryPoint, timed: boolean): string {
  const dateStr = formatDateShortPt(point.date);
  if (timed) {
    const secs = point.sets.map((s) => `${s.durationSeconds ?? 0}s`).join(', ');
    return `Última vez (${dateStr}): ${secs}`;
  }
  const weightText = formatWeightDisplay(point.topWeight, point.loadUnit);
  const repsText = point.repsList.length > 0 ? point.repsList.join(', ') + ' reps' : '';
  return `Última vez (${dateStr}): ${weightText}${repsText ? ` • ${repsText}` : ''}`;
}
