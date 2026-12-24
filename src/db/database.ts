import Dexie, { type Table } from 'dexie';
import { DEFAULT_WORKOUTS, normalizeLoadUnit, PLAN_VERSION } from '../data/defaultPlan';
import type {
  BackupPayload,
  ExerciseDefinition,
  SwimLog,
  UserSettings,
  WorkoutSession,
  WorkoutTemplate,
} from '../types';
import { getLocalDateKey } from '../utils/workoutLogic';

class SwimLiftDatabase extends Dexie {
  workouts!: Table<WorkoutTemplate, string>;
  sessions!: Table<WorkoutSession, string>;
  swimLogs!: Table<SwimLog, string>;
  settings!: Table<UserSettings, string>;

  constructor() {
    super('SwimLiftPratiqueDB');
    this.version(1).stores({
      workouts: '&id, code, activeInRotation',
      sessions: '&id, workoutId, status, startedAt, finishedAt',
      swimLogs: '&date',
      settings: '&id',
    });
  }
}

export const db = new SwimLiftDatabase();

export function createDefaultSettings(): UserSettings {
  return {
    id: 'singleton',
    theme: 'light',
    keepScreenOn: true,
    vibrationEnabled: true,
    soundEnabled: true,
    programStartDate: getLocalDateKey(new Date()),
    planVersion: PLAN_VERSION,
    videoOverrides: {},
  };
}

export async function initializeDatabase(): Promise<void> {
  try {
    if (navigator.storage && navigator.storage.persist) {
      await navigator.storage.persist();
    }
  } catch {
    // Ignore storage persistence request failures
  }

  const existingWorkouts = await db.workouts.count();
  if (existingWorkouts === 0) {
    await db.workouts.bulkPut(DEFAULT_WORKOUTS);
  }

  const existingSettings = await db.settings.get('singleton');
  if (!existingSettings) {
    await db.settings.put(createDefaultSettings());
  } else if (existingSettings.planVersion !== PLAN_VERSION) {
    // Auto-sync bundled default workouts when plan version advances (preserves custom workouts & all sessions/loads)
    for (const defaultWorkout of DEFAULT_WORKOUTS) {
      const current = await db.workouts.get(defaultWorkout.id);
      if (!current || current.isDefault) {
        await db.workouts.put(defaultWorkout);
      }
    }
    await db.settings.put({ ...existingSettings, planVersion: PLAN_VERSION });
  }
}

export async function restoreDefaultWorkouts(): Promise<void> {
  await db.workouts.bulkPut(DEFAULT_WORKOUTS);
}

export async function exportFullBackup(): Promise<BackupPayload> {
  const [workouts, sessions, swimLogs, settings] = await Promise.all([
    db.workouts.toArray(),
    db.sessions.toArray(),
    db.swimLogs.toArray(),
    db.settings.get('singleton'),
  ]);

  return {
    schemaVersion: 1,
    app: 'SwimLift Pratique',
    exportedAt: new Date().toISOString(),
    workouts,
    sessions,
    swimLogs,
    settings: settings ?? createDefaultSettings(),
  };
}

function sanitizeExercise(raw: Record<string, unknown>, index: number): ExerciseDefinition {
  const name = String(raw.name ?? `Exercício ${index + 1}`).trim();
  const sets = Math.max(1, Number(raw.sets ?? 3) || 3);
  const repMin = Math.max(1, Number(raw.repMin ?? 10) || 10);
  const repMax = Math.max(repMin, Number(raw.repMax ?? repMin) || repMin);
  const timed = Boolean(raw.timed);
  const unilateral = Boolean(raw.unilateral);
  const rawPlanB = raw.planB as Record<string, unknown> | undefined;

  return {
    id: String(raw.id ?? `ex_${Date.now()}_${index}`),
    order: Number(raw.order ?? index + 1) || index + 1,
    block: String(raw.block ?? 'Força Principal'),
    name,
    muscles: String(raw.muscles ?? 'Musculação'),
    sets,
    repsLabel: String(
      raw.repsLabel ??
        (timed
          ? `${repMin}–${repMax} seg`
          : repMin === repMax
            ? `${repMin}${unilateral ? ' cada lado' : ''}`
            : `${repMin}–${repMax}${unilateral ? ' cada lado' : ''}`)
    ),
    repMin,
    repMax,
    unilateral,
    timed,
    restSeconds: Math.max(15, Number(raw.restSeconds ?? 60) || 60),
    loadUnit: normalizeLoadUnit(String(raw.loadUnit ?? 'placas')),
    isUpgrade: Boolean(raw.isUpgrade),
    image: raw.image ? String(raw.image) : undefined,
    youtubeVideoId: raw.youtubeVideoId ? String(raw.youtubeVideoId) : undefined,
    videoSearchQuery: String(raw.videoSearchQuery ?? `${name} execução correta`),
    equipmentPratique: String(raw.equipmentPratique ?? 'Consultar aparelho na Pratique'),
    howTo: String(raw.howTo ?? 'Execute com postura controlada (1s firme, 2–3s na volta).'),
    beginnerTip: String(raw.beginnerTip ?? 'Comece leve até dominar o movimento.'),
    poolTransfer: raw.poolTransfer ? String(raw.poolTransfer) : undefined,
    planB:
      rawPlanB && rawPlanB.name
        ? {
            name: String(rawPlanB.name),
            muscles: String(rawPlanB.muscles ?? raw.muscles ?? 'Substituto'),
            loadUnit: normalizeLoadUnit(String(rawPlanB.loadUnit ?? raw.loadUnit ?? 'placas')),
            equipmentPratique: String(rawPlanB.equipmentPratique ?? 'Aparelho alternativo'),
            howTo: String(rawPlanB.howTo ?? 'Execute com controle e boa postura.'),
            beginnerTip: String(rawPlanB.beginnerTip ?? 'Ajuste a carga para o aparelho substituto.'),
            youtubeVideoId: rawPlanB.youtubeVideoId ? String(rawPlanB.youtubeVideoId) : undefined,
            videoSearchQuery: String(
              rawPlanB.videoSearchQuery ?? `${String(rawPlanB.name)} execução correta`
            ),
          }
        : undefined,
  };
}

function sanitizeWorkout(raw: Record<string, unknown>, index: number): WorkoutTemplate {
  const rawExercises = Array.isArray(raw.exercises) ? raw.exercises : [];
  const code = String(raw.code ?? String.fromCharCode(65 + index)).toUpperCase().slice(0, 3);
  const title = String(raw.title ?? `Treino ${code}`).trim();

  return {
    id: String(raw.id ?? `workout_${Date.now()}_${index}`),
    code,
    title,
    shortTitle: String(raw.shortTitle ?? title).slice(0, 40),
    themeColor: String(raw.themeColor ?? '#0284C7'),
    estimatedMinutes: Math.max(10, Number(raw.estimatedMinutes ?? 45) || 45),
    poolFocus: raw.poolFocus ? String(raw.poolFocus) : undefined,
    muscleTags: Array.isArray(raw.muscleTags) ? raw.muscleTags.map(String) : [],
    infographicImage: raw.infographicImage ? String(raw.infographicImage) : undefined,
    optionalWarmupNote: raw.optionalWarmupNote ? String(raw.optionalWarmupNote) : undefined,
    activeInRotation: raw.activeInRotation !== undefined ? Boolean(raw.activeInRotation) : true,
    isDefault: Boolean(raw.isDefault),
    exercises: rawExercises.map((ex, i) =>
      sanitizeExercise((ex ?? {}) as Record<string, unknown>, i)
    ),
    updatedAt: new Date().toISOString(),
  };
}

export async function importJsonData(
  jsonText: string
): Promise<{ importedWorkouts: number; importedSessions: number; kind: 'backup' | 'workouts' }> {
  const parsed = JSON.parse(jsonText) as Record<string, unknown> | unknown[];

  // Full Backup format
  if (
    !Array.isArray(parsed) &&
    parsed &&
    typeof parsed === 'object' &&
    'schemaVersion' in parsed &&
    Array.isArray(parsed.workouts)
  ) {
    const workouts = (parsed.workouts as Record<string, unknown>[]).map(sanitizeWorkout);
    const sessions = Array.isArray(parsed.sessions) ? (parsed.sessions as WorkoutSession[]) : [];
    const swimLogs = Array.isArray(parsed.swimLogs) ? (parsed.swimLogs as SwimLog[]) : [];
    const settings = parsed.settings as UserSettings | undefined;

    await db.transaction('rw', [db.workouts, db.sessions, db.swimLogs, db.settings], async () => {
      if (workouts.length > 0) await db.workouts.bulkPut(workouts);
      if (sessions.length > 0) await db.sessions.bulkPut(sessions);
      if (swimLogs.length > 0) await db.swimLogs.bulkPut(swimLogs);
      if (settings && settings.id === 'singleton') await db.settings.put(settings);
    });

    return {
      importedWorkouts: workouts.length,
      importedSessions: sessions.length,
      kind: 'backup',
    };
  }

  // workout_plan.json format ({ days: [...] })
  if (!Array.isArray(parsed) && parsed && typeof parsed === 'object' && Array.isArray(parsed.days)) {
    const workouts = (parsed.days as Record<string, unknown>[]).map(sanitizeWorkout);
    await db.workouts.bulkPut(workouts);
    return { importedWorkouts: workouts.length, importedSessions: 0, kind: 'workouts' };
  }

  // Array of workouts
  if (Array.isArray(parsed)) {
    const workouts = parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map(sanitizeWorkout);
    if (workouts.length === 0) {
      throw new Error('Nenhum treino válido encontrado no JSON.');
    }
    await db.workouts.bulkPut(workouts);
    return { importedWorkouts: workouts.length, importedSessions: 0, kind: 'workouts' };
  }

  // Single WorkoutTemplate object
  if (parsed && typeof parsed === 'object' && Array.isArray(parsed.exercises)) {
    const workout = sanitizeWorkout(parsed, 0);
    await db.workouts.put(workout);
    return { importedWorkouts: 1, importedSessions: 0, kind: 'workouts' };
  }

  throw new Error(
    'Formato JSON não reconhecido. Envie um treino (com "exercises"), um plano (com "days") ou um backup completo.'
  );
}
