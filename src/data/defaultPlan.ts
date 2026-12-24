import rawPlan from '../../data/workout_plan.json';
import type {
  GoldenRule,
  LoadUnit,
  ProgressionStep,
  WeeklyTemplateDay,
  WorkoutTemplate,
} from '../types';

export const APP_NAME = rawPlan.appName;
export const PLAN_VERSION = rawPlan.version;
export const HERO_IMAGE = rawPlan.heroImage;
export const GOLDEN_RULES = rawPlan.goldenRules as GoldenRule[];
export const WEEKLY_TEMPLATE = rawPlan.weeklyTemplate as WeeklyTemplateDay[];
export const PROGRESSION_PLAN = rawPlan.progressionPlan as ProgressionStep[];

export function normalizeLoadUnit(unit?: string): LoadUnit {
  if (unit === 'placas') return 'placas';
  if (unit === 'kg_per_dumbbell' || unit === 'kg/halter') return 'kg_per_dumbbell';
  if (unit === 'kg_total' || unit === 'kg') return 'kg_total';
  return 'bodyweight';
}

export const DEFAULT_WORKOUTS: WorkoutTemplate[] = rawPlan.days.map((day) => ({
  id: day.id,
  code: day.code,
  title: day.title,
  shortTitle: day.shortTitle,
  themeColor: day.themeColor,
  estimatedMinutes: day.estimatedMinutes,
  poolFocus: day.poolFocus,
  muscleTags: day.muscleTags,
  infographicImage: day.infographicImage,
  optionalWarmupNote:
    'optionalWarmupNote' in day ? (day.optionalWarmupNote as string | undefined) : undefined,
  activeInRotation: day.activeInRotation ?? true,
  isDefault: day.isDefault ?? true,
  updatedAt: '2026-12-24T00:00:00.000Z',
  exercises: day.exercises.map((ex) => ({
    ...ex,
    loadUnit: normalizeLoadUnit(ex.loadUnit),
    planB: ex.planB
      ? {
          ...ex.planB,
          loadUnit: normalizeLoadUnit(ex.planB.loadUnit),
        }
      : undefined,
  })),
}));

export function resolveAssetUrl(assetPath?: string): string | undefined {
  if (!assetPath) return undefined;
  if (
    assetPath.startsWith('http://') ||
    assetPath.startsWith('https://') ||
    assetPath.startsWith('data:')
  ) {
    return assetPath;
  }
  const clean = assetPath.replace(/^\/+/, '');
  return `${import.meta.env.BASE_URL}${clean}`;
}
