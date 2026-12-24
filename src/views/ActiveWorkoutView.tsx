import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpCircle,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Dumbbell,
  Info,
  Lightbulb,
  ListOrdered,
  Minus,
  Plus,
  RefreshCw,
  ShieldAlert,
  Smile,
  Meh,
  StickyNote,
  Timer,
  Trash2,
  Trophy,
  Waves,
  Wrench,
  X,
} from 'lucide-react';
import type {
  ExerciseDefinition,
  LoadUnit,
  SessionExerciseEntry,
  SetLog,
  ShoulderStatus,
  UserSettings,
  WorkoutSession,
  WorkoutTemplate,
} from '../types';
import { playGentleChime, triggerVibration, useWakeLock } from '../utils/androidApis';
import {
  buildPrefilledSets,
  formatClock,
  formatWeightDisplay,
  getExerciseSummary,
  getHistoryKey,
  getLoadStep,
  getLoadUnitLabel,
  getLoadUnitShort,
  summarizeLastPointInline,
} from '../utils/workoutLogic';
import { PlankTimerInline } from '../components/PlankTimerInline';
import { RestTimerBar } from '../components/RestTimerBar';
import { YouTubeSection } from '../components/YouTubeSection';

interface ActiveWorkoutViewProps {
  session: WorkoutSession;
  workout: WorkoutTemplate;
  completedSessions: WorkoutSession[];
  settings: UserSettings;
  onUpdateSession: (next: WorkoutSession) => void;
  onFinishSession: (finalSession: WorkoutSession) => void;
  onDiscardSession: () => void;
  onSaveVideoOverride: (key: string, videoId: string) => void;
  onToggleSound: () => void;
  onOpenZoom: (src: string, title: string) => void;
}

type SupportTab = 'equipment' | 'tip' | 'planB' | 'pool';

export function ActiveWorkoutView({
  session,
  workout,
  completedSessions,
  settings,
  onUpdateSession,
  onFinishSession,
  onDiscardSession,
  onSaveVideoOverride,
  onToggleSound,
  onOpenZoom,
}: ActiveWorkoutViewProps) {
  useWakeLock(settings.keepScreenOn);

  const [elapsedSeconds, setElapsedSeconds] = useState(() =>
    Math.max(0, Math.floor((Date.now() - new Date(session.startedAt).getTime()) / 1000))
  );
  const [supportTab, setSupportTab] = useState<SupportTab>('tip');
  const [showOrderDrawer, setShowOrderDrawer] = useState(false);
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [showNoteInput, setShowNoteInput] = useState(false);
  const [showBodyweightExtra, setShowBodyweightExtra] = useState(false);
  const [shoulderStatus, setShoulderStatus] = useState<ShoulderStatus>('good');
  const [sessionNotes, setSessionNotes] = useState(session.notes ?? '');

  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsedSeconds(
        Math.max(0, Math.floor((Date.now() - new Date(session.startedAt).getTime()) / 1000))
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, [session.startedAt]);

  const exercisesById = useMemo(() => {
    const map = new Map<string, ExerciseDefinition>();
    for (const ex of workout.exercises) map.set(ex.id, ex);
    return map;
  }, [workout.exercises]);

  const currentIdx = Math.max(
    0,
    session.entries.findIndex((e) => e.exerciseId === session.currentExerciseId)
  );
  const currentEntry = session.entries[currentIdx] ?? session.entries[0];
  const currentExercise = currentEntry ? exercisesById.get(currentEntry.exerciseId) : undefined;

  useEffect(() => {
    if (!currentEntry) return;
    setShowNoteInput(Boolean(currentEntry.note));
    const hasExtraWeight = currentEntry.sets.some(
      (s) => s.loadUnit === 'bodyweight' && s.weight !== null && s.weight > 0
    );
    setShowBodyweightExtra(hasExtraWeight);
  }, [currentEntry?.exerciseId, currentEntry?.usedPlanB]);

  const completedExercisesCount = useMemo(
    () => session.entries.filter((e) => e.sets.length > 0 && e.sets.every((s) => s.completed)).length,
    [session.entries]
  );

  const totalDoneSets = useMemo(
    () => session.entries.reduce((acc, e) => acc + e.sets.filter((s) => s.completed).length, 0),
    [session.entries]
  );

  const summary = useMemo(() => {
    if (!currentExercise || !currentEntry) return null;
    return getExerciseSummary(completedSessions, currentExercise, currentEntry.usedPlanB);
  }, [completedSessions, currentExercise, currentEntry]);

  if (!currentEntry || !currentExercise) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
        <p className="text-base font-semibold">Nenhum exercício encontrado neste treino.</p>
        <button
          type="button"
          onClick={onDiscardSession}
          className="mt-4 rounded-xl bg-sky-600 px-5 py-3 text-sm font-bold text-white"
        >
          Voltar para Hoje
        </button>
      </div>
    );
  }

  const activePlanB = currentEntry.usedPlanB ? currentExercise.planB : undefined;
  const displayName = activePlanB ? activePlanB.name : currentExercise.name;
  const displayMuscles = activePlanB ? activePlanB.muscles : currentExercise.muscles;
  const displayEquipment = activePlanB
    ? activePlanB.equipmentPratique
    : currentExercise.equipmentPratique;
  const displayHowTo = activePlanB ? activePlanB.howTo : currentExercise.howTo;
  const displayTip = activePlanB ? activePlanB.beginnerTip : currentExercise.beginnerTip;
  const activeUnit: LoadUnit = activePlanB ? activePlanB.loadUnit : currentExercise.loadUnit;
  const videoOverrideKey = getHistoryKey(currentExercise.id, currentEntry.usedPlanB);
  const resolvedVideoId =
    settings.videoOverrides[videoOverrideKey] ??
    (activePlanB ? activePlanB.youtubeVideoId : currentExercise.youtubeVideoId);
  const resolvedSearchQuery = activePlanB
    ? activePlanB.videoSearchQuery
    : currentExercise.videoSearchQuery;

  const updateCurrentEntry = (
    updater: (entry: SessionExerciseEntry) => SessionExerciseEntry,
    extraSessionPatch?: Partial<WorkoutSession>
  ) => {
    const nextEntries = session.entries.map((entry, idx) =>
      idx === currentIdx ? updater(entry) : entry
    );
    onUpdateSession({
      ...session,
      ...extraSessionPatch,
      entries: nextEntries,
    });
  };

  const selectExerciseById = (exerciseId: string) => {
    onUpdateSession({
      ...session,
      currentExerciseId: exerciseId,
    });
    setShowOrderDrawer(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startRestTimer = (seconds: number) => {
    onUpdateSession({
      ...session,
      restTimer: {
        endsAt: Date.now() + seconds * 1000,
        totalSeconds: seconds,
        exerciseId: currentExercise.id,
      },
    });
  };

  const handleTogglePlanB = () => {
    if (!currentExercise.planB) return;
    const nextUsedPlanB = !currentEntry.usedPlanB;
    const freshSets = buildPrefilledSets(currentExercise, nextUsedPlanB, completedSessions);

    updateCurrentEntry((entry) => ({
      ...entry,
      usedPlanB: nextUsedPlanB,
      planBName: nextUsedPlanB ? currentExercise.planB?.name : undefined,
      historyKey: getHistoryKey(currentExercise.id, nextUsedPlanB),
      sets: freshSets,
    }));
    triggerVibration(40, settings.vibrationEnabled);
  };

  const handleUpdateSetWeight = (setIndex: number, rawWeight: number | null) => {
    const cleanWeight = rawWeight === null ? null : Math.max(0, Number(rawWeight.toFixed(1)));
    updateCurrentEntry((entry) => ({
      ...entry,
      sets: entry.sets.map((set, i) => {
        if (i === setIndex) return { ...set, weight: cleanWeight };
        // Cascade weight from Set 1 to uncompleted subsequent sets for convenience
        if (setIndex === 0 && i > 0 && !set.completed) {
          return { ...set, weight: cleanWeight };
        }
        return set;
      }),
    }));
  };

  const handleApplySuggestedWeight = (suggestedWeight: number) => {
    updateCurrentEntry((entry) => ({
      ...entry,
      sets: entry.sets.map((set) =>
        set.completed ? set : { ...set, weight: suggestedWeight }
      ),
    }));
    triggerVibration(35, settings.vibrationEnabled);
  };

  const handleUpdateSetReps = (setIndex: number, nextReps: number) => {
    const clamped = Math.max(1, Math.min(200, Math.round(nextReps)));
    updateCurrentEntry((entry) => ({
      ...entry,
      sets: entry.sets.map((set, i) => (i === setIndex ? { ...set, reps: clamped } : set)),
    }));
  };

  const handleUpdateSetDuration = (setIndex: number, nextSecs: number) => {
    const clamped = Math.max(5, Math.min(600, Math.round(nextSecs)));
    updateCurrentEntry((entry) => ({
      ...entry,
      sets: entry.sets.map((set, i) =>
        i === setIndex ? { ...set, durationSeconds: clamped } : set
      ),
    }));
  };

  const handleToggleSide = (setIndex: number, side: 'left' | 'right') => {
    let shouldComplete = false;
    updateCurrentEntry(
      (entry) => {
        const sets = entry.sets.map((set, i) => {
          if (i !== setIndex) return set;
          const leftDone = side === 'left' ? !set.leftDone : Boolean(set.leftDone);
          const rightDone = side === 'right' ? !set.rightDone : Boolean(set.rightDone);
          const bothDone = leftDone && rightDone;
          if (bothDone && !set.completed) shouldComplete = true;
          return {
            ...set,
            leftDone,
            rightDone,
            completed: bothDone ? true : set.completed,
            completedAt: bothDone && !set.completed ? new Date().toISOString() : set.completedAt,
          };
        });
        return { ...entry, sets };
      },
      shouldComplete
        ? {
            restTimer: {
              endsAt: Date.now() + currentExercise.restSeconds * 1000,
              totalSeconds: currentExercise.restSeconds,
              exerciseId: currentExercise.id,
            },
          }
        : undefined
    );
    triggerVibration(shouldComplete ? 45 : 20, settings.vibrationEnabled);
    if (shouldComplete) {
      playGentleChime(settings.soundEnabled, 'check');
    }
  };

  const handleToggleSetCompleted = (setIndex: number) => {
    const targetSet = currentEntry.sets[setIndex];
    if (!targetSet) return;
    const nextCompleted = !targetSet.completed;

    updateCurrentEntry(
      (entry) => ({
        ...entry,
        sets: entry.sets.map((set, i) =>
          i === setIndex
            ? {
                ...set,
                completed: nextCompleted,
                completedAt: nextCompleted ? new Date().toISOString() : undefined,
                leftDone: currentExercise.unilateral ? nextCompleted : set.leftDone,
                rightDone: currentExercise.unilateral ? nextCompleted : set.rightDone,
              }
            : set
        ),
      }),
      nextCompleted
        ? {
            restTimer: {
              endsAt: Date.now() + currentExercise.restSeconds * 1000,
              totalSeconds: currentExercise.restSeconds,
              exerciseId: currentExercise.id,
            },
          }
        : undefined
    );

    if (nextCompleted) {
      triggerVibration(40, settings.vibrationEnabled);
      playGentleChime(settings.soundEnabled, 'check');
    }
  };

  const handlePlankComplete = (seconds: number) => {
    const nextIncompleteIdx = currentEntry.sets.findIndex((s) => !s.completed);
    const targetIdx = nextIncompleteIdx >= 0 ? nextIncompleteIdx : currentEntry.sets.length - 1;

    updateCurrentEntry(
      (entry) => ({
        ...entry,
        sets: entry.sets.map((set, i) =>
          i === targetIdx
            ? {
                ...set,
                durationSeconds: seconds,
                completed: true,
                completedAt: new Date().toISOString(),
              }
            : set
        ),
      }),
      {
        restTimer: {
          endsAt: Date.now() + currentExercise.restSeconds * 1000,
          totalSeconds: currentExercise.restSeconds,
          exerciseId: currentExercise.id,
        },
      }
    );
    triggerVibration(50, settings.vibrationEnabled);
  };

  const handleAddExtraSet = () => {
    const lastSet = currentEntry.sets[currentEntry.sets.length - 1];
    const newSet: SetLog = {
      setNumber: currentEntry.sets.length + 1,
      weight: lastSet?.weight ?? null,
      loadUnit: activeUnit,
      reps: currentExercise.timed ? null : lastSet?.reps ?? currentExercise.repMin,
      durationSeconds: currentExercise.timed
        ? lastSet?.durationSeconds ?? currentExercise.repMin
        : undefined,
      leftDone: currentExercise.unilateral ? false : undefined,
      rightDone: currentExercise.unilateral ? false : undefined,
      completed: false,
    };
    updateCurrentEntry((entry) => ({
      ...entry,
      sets: [...entry.sets, newSet],
    }));
  };

  const handleRemoveLastSet = () => {
    if (currentEntry.sets.length <= 1) return;
    updateCurrentEntry((entry) => ({
      ...entry,
      sets: entry.sets.slice(0, -1),
    }));
  };

  const handleAdjustRestTimer = (delta: number) => {
    if (!session.restTimer) return;
    const nextEndsAt = Math.max(Date.now() + 1000, session.restTimer.endsAt + delta * 1000);
    const nextTotal = Math.max(15, session.restTimer.totalSeconds + delta);
    onUpdateSession({
      ...session,
      restTimer: {
        ...session.restTimer,
        endsAt: nextEndsAt,
        totalSeconds: nextTotal,
      },
    });
  };

  const handleDismissRestTimer = () => {
    onUpdateSession({
      ...session,
      restTimer: null,
    });
  };

  const handleConfirmFinish = () => {
    const finishedAt = new Date().toISOString();
    const durationSeconds = Math.max(
      60,
      Math.floor((Date.now() - new Date(session.startedAt).getTime()) / 1000)
    );
    onFinishSession({
      ...session,
      status: 'completed',
      finishedAt,
      durationSeconds,
      shoulderStatus,
      notes: sessionNotes.trim() || undefined,
      restTimer: null,
    });
  };

  const allSetsDoneHere =
    currentEntry.sets.length > 0 && currentEntry.sets.every((s) => s.completed);
  const nextPendingEntry =
    session.entries.find(
      (e, idx) => idx > currentIdx && !e.sets.every((s) => s.completed)
    ) ?? session.entries.find((e) => e.exerciseId !== currentEntry.exerciseId && !e.sets.every((s) => s.completed));

  const step = getLoadStep(activeUnit);

  // Compute PR highlights for finish modal
  const prHighlights = useMemo(() => {
    if (!showFinishModal) return [];
    const highlights: string[] = [];
    for (const entry of session.entries) {
      const ex = exercisesById.get(entry.exerciseId);
      if (!ex) continue;
      const done = entry.sets.filter((s) => s.completed);
      if (done.length === 0) continue;
      const exSummary = getExerciseSummary(completedSessions, ex, entry.usedPlanB);
      if (ex.timed) {
        const bestToday = Math.max(...done.map((s) => s.durationSeconds ?? 0));
        if (exSummary.prDuration !== null && bestToday > exSummary.prDuration) {
          highlights.push(`${entry.planBName ?? entry.exerciseName}: ${bestToday}s`);
        }
      } else {
        const weightsToday = done.map((s) => s.weight ?? 0);
        const topToday = Math.max(...weightsToday);
        if (topToday > 0 && exSummary.prWeight !== null && topToday > exSummary.prWeight) {
          highlights.push(
            `${entry.planBName ?? entry.exerciseName}: ${formatWeightDisplay(
              topToday,
              done[0].loadUnit
            )}`
          );
        }
      }
    }
    return highlights;
  }, [showFinishModal, session.entries, exercisesById, completedSessions]);

  return (
    <div className="min-h-screen bg-slate-50 pb-40 dark:bg-slate-950">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto max-w-lg px-3.5 pt-3 pb-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm font-black text-white shadow-xs"
                style={{ backgroundColor: session.workoutThemeColor }}
              >
                {session.workoutCode}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                    {workout.shortTitle}
                  </span>
                  <span className="tabular-nums inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    <Clock className="h-3 w-3" />
                    {formatClock(elapsedSeconds)}
                  </span>
                </div>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Exercício {currentIdx + 1} de {session.entries.length} • {completedExercisesCount}{' '}
                  concluído{completedExercisesCount === 1 ? '' : 's'}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowOrderDrawer(true)}
                className="flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ListOrdered className="h-4 w-4" />
                Lista
              </button>
              <button
                type="button"
                onClick={() => setShowFinishModal(true)}
                className="flex h-9 items-center rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white shadow-xs active:scale-95"
              >
                Finalizar
              </button>
            </div>
          </div>

          {/* Segmented progress bar */}
          <div className="mt-2.5 flex gap-1">
            {session.entries.map((entry, idx) => {
              const isDone = entry.sets.length > 0 && entry.sets.every((s) => s.completed);
              const isPartial = !isDone && entry.sets.some((s) => s.completed);
              const isCurrent = idx === currentIdx;
              return (
                <button
                  key={entry.exerciseId}
                  type="button"
                  onClick={() => selectExerciseById(entry.exerciseId)}
                  aria-label={`Ir para exercício ${idx + 1}`}
                  className={`h-2 flex-1 rounded-full transition-all ${
                    isDone
                      ? 'bg-emerald-500'
                      : isCurrent
                        ? 'bg-sky-600 ring-2 ring-sky-200 dark:ring-sky-900'
                        : isPartial
                          ? 'bg-amber-400'
                          : 'bg-slate-200 dark:bg-slate-800'
                  }`}
                />
              );
            })}
          </div>

          {/* RIR 1-2 quick toggle bar */}
          {session.swimTomorrow && (
            <div className="mt-2 flex items-center justify-between rounded-xl bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
              <span className="flex items-center gap-1.5">
                <Waves className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                Véspera de piscina: pare 1–2 reps antes da falha (RIR 1–2)
              </span>
              <button
                type="button"
                onClick={() => onUpdateSession({ ...session, swimTomorrow: false })}
                className="ml-2 text-amber-600 underline dark:text-amber-300"
              >
                Desligar
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-lg space-y-3.5 px-3.5 pt-3.5">
        {/* Optional warmup note on Exercise 1 */}
        {currentIdx === 0 && workout.optionalWarmupNote && (
          <div className="flex items-start gap-2 rounded-2xl border border-teal-200 bg-teal-50/80 px-3.5 py-2.5 text-xs text-teal-900 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
            <span>{workout.optionalWarmupNote}</span>
          </div>
        )}

        {/* Exercise Visual & Info Card */}
        <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          {/* Block & badges */}
          <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-sky-700 dark:bg-sky-950 dark:text-sky-300">
              {currentExercise.block}
            </span>
            {currentExercise.isUpgrade && !currentEntry.usedPlanB && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                ⭐ UPGRADE
              </span>
            )}
            {currentEntry.usedPlanB && (
              <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-[11px] font-bold text-purple-800 dark:bg-purple-950 dark:text-purple-200">
                🔄 PLANO B ATIVO
              </span>
            )}
            {currentExercise.unilateral && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                Unilateral (Esq/Dir)
              </span>
            )}
          </div>

          <h1 className="text-xl leading-tight font-extrabold text-slate-900 dark:text-white">
            {displayName}
          </h1>
          <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            {displayMuscles}
          </p>

          {/* Meta badges */}
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1 text-slate-800 dark:bg-slate-800 dark:text-slate-200">
              <Dumbbell className="h-3.5 w-3.5 text-sky-600" />
              {currentExercise.sets} × {currentExercise.repsLabel}
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <Timer className="h-3.5 w-3.5 text-teal-600" />
              Descanso {currentExercise.restSeconds}s
            </span>
            <span className="inline-flex items-center rounded-xl bg-slate-100 px-2.5 py-1 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {getLoadUnitLabel(activeUnit)}
            </span>
          </div>

          {/* Media: Local Illustration + YouTube */}
          <div className="mt-3.5">
            <YouTubeSection
              title={displayName}
              image={currentExercise.image}
              videoId={resolvedVideoId}
              searchQuery={resolvedSearchQuery}
              isPlanB={currentEntry.usedPlanB}
              onSaveVideoOverride={(id) => onSaveVideoOverride(videoOverrideKey, id)}
              onOpenZoom={onOpenZoom}
            />
          </div>

          {/* Compact Support Tabs */}
          <div className="mt-3.5">
            <div className="grid grid-cols-4 gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800">
              {(
                [
                  { id: 'tip', label: 'Dica', icon: Lightbulb },
                  { id: 'equipment', label: 'Aparelho', icon: Wrench },
                  { id: 'planB', label: 'Plano B', icon: RefreshCw },
                  { id: 'pool', label: 'Piscina', icon: Waves },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = supportTab === id;
                const highlightPlanB = id === 'planB' && currentEntry.usedPlanB;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSupportTab(id)}
                    className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[11px] font-bold transition ${
                      active
                        ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-700 dark:text-sky-300'
                        : highlightPlanB
                          ? 'text-purple-700 dark:text-purple-300'
                          : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 rounded-2xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
              {supportTab === 'equipment' && (
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    Onde achar / ajustar na Pratique:
                  </p>
                  <p className="mt-1">{displayEquipment}</p>
                </div>
              )}

              {supportTab === 'tip' && (
                <div className="space-y-2">
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">Execução rápida:</p>
                    <p className="mt-0.5">{displayHowTo}</p>
                  </div>
                  <div className="rounded-xl bg-amber-50 p-2.5 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                    <span className="font-bold">💡 Dica de novato: </span>
                    {displayTip}
                  </div>
                </div>
              )}

              {supportTab === 'planB' && (
                <div className="space-y-2.5">
                  {currentExercise.planB ? (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-bold tracking-wide text-purple-700 uppercase dark:text-purple-300">
                            {currentEntry.usedPlanB
                              ? 'Substituto em uso neste treino'
                              : 'Aparelho ocupado? Use este substituto:'}
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                            {currentExercise.planB.name}
                          </p>
                        </div>
                      </div>
                      <p>{currentExercise.planB.equipmentPratique}</p>
                      <p className="text-slate-600 dark:text-slate-300">
                        {currentExercise.planB.howTo}
                      </p>
                      <button
                        type="button"
                        onClick={handleTogglePlanB}
                        className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold shadow-xs active:scale-95 ${
                          currentEntry.usedPlanB
                            ? 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-white'
                            : 'bg-purple-600 text-white'
                        }`}
                      >
                        <RefreshCw className="h-4 w-4" />
                        {currentEntry.usedPlanB
                          ? `Voltar para ${currentExercise.name}`
                          : 'Usar Plano B neste treino (histórico separado)'}
                      </button>
                    </>
                  ) : (
                    <p>
                      Nenhum Plano B cadastrado para este exercício. Você pode adicionar um no
                      Editor de Treinos ou pular para outro aparelho usando o botão{' '}
                      <strong>Lista</strong> no topo.
                    </p>
                  )}
                </div>
              )}

              {supportTab === 'pool' && (
                <div>
                  <p className="font-bold text-sky-800 dark:text-sky-300">
                    🏊 Como isso melhora sua natação:
                  </p>
                  <p className="mt-1">
                    {currentExercise.poolTransfer ??
                      'Constrói base de força e estabilidade para uma braçada mais eficiente.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Last Session Reference & Progression Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          {summary?.lastPoint ? (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold tracking-wide text-slate-400 uppercase">
                    Referência Anterior {currentEntry.usedPlanB ? '(Plano B)' : ''}
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                    {summarizeLastPointInline(summary.lastPoint, currentExercise.timed)}
                  </p>
                  {summary.lastPoint.note && (
                    <p className="mt-0.5 text-xs text-slate-500 italic dark:text-slate-400">
                      “{summary.lastPoint.note}”
                    </p>
                  )}
                </div>
                {summary.prWeight !== null && !currentExercise.timed && (
                  <span className="shrink-0 rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    PR: {formatWeightDisplay(summary.prWeight, activeUnit)}
                  </span>
                )}
              </div>

              {summary.progressionMessage && (
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${
                    summary.blockedByShoulder
                      ? 'bg-red-50 text-red-800 dark:bg-red-950/50 dark:text-red-200'
                      : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                  }`}
                >
                  <span className="flex items-start gap-1.5">
                    {summary.blockedByShoulder ? (
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    ) : (
                      <ArrowUpCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    )}
                    {summary.progressionMessage}
                  </span>
                  {summary.suggestedWeight !== null && !summary.blockedByShoulder && (
                    <button
                      type="button"
                      onClick={() => handleApplySuggestedWeight(summary.suggestedWeight!)}
                      className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white active:scale-95"
                    >
                      Aplicar {formatWeightDisplay(summary.suggestedWeight, activeUnit)}
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950 dark:text-sky-300">
                <Dumbbell className="h-4 w-4" />
              </span>
              <div>
                <p className="font-bold text-slate-900 dark:text-white">
                  Primeira vez registrando {currentEntry.usedPlanB ? 'este Plano B' : 'este exercício'}
                </p>
                <p>
                  Comece leve — anote o peso abaixo para o app lembrar automaticamente na próxima
                  sessão.
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Sets Checklist & Load Logging */}
        <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Séries & Carga
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Toque em ✓ ao terminar a série para iniciar o descanso ({currentExercise.restSeconds}
                s)
              </p>
            </div>
            {activeUnit === 'bodyweight' && !currentExercise.timed && (
              <button
                type="button"
                onClick={() => setShowBodyweightExtra((v) => !v)}
                className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {showBodyweightExtra ? 'Ocultar +kg' : '+ Carga extra'}
              </button>
            )}
          </div>

          {/* Inline stopwatch for timed exercises (Prancha) */}
          {currentExercise.timed && (
            <div className="mb-3.5">
              <PlankTimerInline
                targetMin={currentExercise.repMin}
                targetMax={currentExercise.repMax}
                vibrationEnabled={settings.vibrationEnabled}
                soundEnabled={settings.soundEnabled}
                onComplete={handlePlankComplete}
              />
            </div>
          )}

          {/* Set Rows */}
          <div className="space-y-2.5">
            {currentEntry.sets.map((set, idx) => {
              const showWeightControls =
                !currentExercise.timed &&
                (activeUnit !== 'bodyweight' || showBodyweightExtra);

              return (
                <div
                  key={set.setNumber}
                  className={`rounded-2xl border p-2.5 transition ${
                    set.completed
                      ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30'
                      : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    {/* Set number badge */}
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold ${
                        set.completed
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white text-slate-700 shadow-2xs dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      S{set.setNumber}
                    </span>

                    {/* Weight stepper */}
                    {showWeightControls && (
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="mb-0.5 truncate text-center text-[10px] font-semibold text-slate-500 uppercase dark:text-slate-400">
                          {activeUnit === 'bodyweight' ? '+ kg' : getLoadUnitShort(activeUnit)}
                        </span>
                        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-0.5 py-0.5 dark:border-slate-700 dark:bg-slate-900">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateSetWeight(idx, Math.max(0, (set.weight ?? 0) - step))
                            }
                            className="flex h-9 w-6 shrink-0 items-center justify-center rounded-lg text-slate-600 active:bg-slate-100 dark:text-slate-300 dark:active:bg-slate-800"
                            aria-label="Diminuir carga"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <input
                            type="number"
                            inputMode="decimal"
                            step="any"
                            value={set.weight ?? ''}
                            placeholder="0"
                            onChange={(e) => {
                              const val = e.target.value;
                              handleUpdateSetWeight(idx, val === '' ? null : Number(val));
                            }}
                            className="tabular-nums w-full min-w-8 flex-1 bg-transparent px-0 text-center text-sm font-extrabold text-slate-900 focus:outline-none dark:text-white"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateSetWeight(idx, (set.weight ?? 0) + step)}
                            className="flex h-9 w-6 shrink-0 items-center justify-center rounded-lg text-slate-600 active:bg-slate-100 dark:text-slate-300 dark:active:bg-slate-800"
                            aria-label="Aumentar carga"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Reps or Seconds stepper */}
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="mb-0.5 truncate text-center text-[10px] font-semibold text-slate-500 uppercase dark:text-slate-400">
                        {currentExercise.timed
                          ? 'segundos'
                          : currentExercise.unilateral
                            ? 'reps/lado'
                            : 'reps'}
                      </span>
                      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-0.5 py-0.5 dark:border-slate-700 dark:bg-slate-900">
                        <button
                          type="button"
                          onClick={() =>
                            currentExercise.timed
                              ? handleUpdateSetDuration(idx, (set.durationSeconds ?? 30) - 5)
                              : handleUpdateSetReps(idx, (set.reps ?? currentExercise.repMin) - 1)
                          }
                          className="flex h-9 w-6 shrink-0 items-center justify-center rounded-lg text-slate-600 active:bg-slate-100 dark:text-slate-300 dark:active:bg-slate-800"
                          aria-label="Diminuir"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          inputMode="numeric"
                          value={
                            currentExercise.timed
                              ? (set.durationSeconds ?? '')
                              : (set.reps ?? '')
                          }
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (Number.isNaN(val)) return;
                            if (currentExercise.timed) {
                              handleUpdateSetDuration(idx, val);
                            } else {
                              handleUpdateSetReps(idx, val);
                            }
                          }}
                          className="tabular-nums w-full min-w-8 flex-1 bg-transparent px-0 text-center text-sm font-extrabold text-slate-900 focus:outline-none dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            currentExercise.timed
                              ? handleUpdateSetDuration(idx, (set.durationSeconds ?? 30) + 5)
                              : handleUpdateSetReps(idx, (set.reps ?? currentExercise.repMin) + 1)
                          }
                          className="flex h-9 w-6 shrink-0 items-center justify-center rounded-lg text-slate-600 active:bg-slate-100 dark:text-slate-300 dark:active:bg-slate-800"
                          aria-label="Aumentar"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Complete Check Button */}
                    <button
                      type="button"
                      onClick={() => handleToggleSetCompleted(idx)}
                      aria-label={`Marcar série ${set.setNumber}`}
                      className={`mt-4 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition active:scale-95 ${
                        set.completed
                          ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                          : 'border-2 border-slate-300 bg-white text-slate-400 dark:border-slate-600 dark:bg-slate-900'
                      }`}
                    >
                      <Check className="h-5 w-5 stroke-[2.8]" />
                    </button>
                  </div>

                  {/* Unilateral L/R helper pills */}
                  {currentExercise.unilateral && (
                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-200/70 pt-2 dark:border-slate-700/60">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Controle de lados:
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleSide(idx, 'left')}
                          className={`rounded-lg px-3 py-1 text-xs font-bold transition active:scale-95 ${
                            set.leftDone
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700'
                          }`}
                        >
                          {set.leftDone ? '✓ ' : ''}Esquerdo
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleSide(idx, 'right')}
                          className={`rounded-lg px-3 py-1 text-xs font-bold transition active:scale-95 ${
                            set.rightDone
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700'
                          }`}
                        >
                          {set.rightDone ? '✓ ' : ''}Direito
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Extra set & Note row */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAddExtraSet}
                className="inline-flex h-9 items-center gap-1 rounded-xl bg-slate-100 px-3 text-xs font-semibold text-slate-700 active:scale-95 dark:bg-slate-800 dark:text-slate-200"
              >
                <Plus className="h-3.5 w-3.5" />
                Série
              </button>
              {currentEntry.sets.length > 1 && (
                <button
                  type="button"
                  onClick={handleRemoveLastSet}
                  className="inline-flex h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-medium text-slate-500 active:bg-slate-100 dark:text-slate-400"
                >
                  Remover última
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => startRestTimer(currentExercise.restSeconds)}
                className="inline-flex h-9 items-center gap-1 rounded-xl bg-sky-50 px-3 text-xs font-semibold text-sky-700 active:scale-95 dark:bg-sky-950/60 dark:text-sky-300"
              >
                <Timer className="h-3.5 w-3.5" />
                {currentExercise.restSeconds}s
              </button>
              <button
                type="button"
                onClick={() => setShowNoteInput((v) => !v)}
                className={`inline-flex h-9 items-center gap-1 rounded-xl px-3 text-xs font-semibold active:scale-95 ${
                  currentEntry.note
                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <StickyNote className="h-3.5 w-3.5" />
                Nota
              </button>
            </div>
          </div>

          {showNoteInput && (
            <div className="mt-2.5">
              <input
                type="text"
                value={currentEntry.note ?? ''}
                onChange={(e) =>
                  updateCurrentEntry((entry) => ({ ...entry, note: e.target.value }))
                }
                placeholder="Ex.: Polia da parede é mais pesada / banco na regulagem 3..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          )}
        </section>

        {/* Bottom Exercise Navigation */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            disabled={currentIdx === 0}
            onClick={() => selectExerciseById(session.entries[currentIdx - 1].exerciseId)}
            className="flex h-13 items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white text-sm font-bold text-slate-700 shadow-2xs active:scale-95 disabled:opacity-40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeft className="h-4 w-4" />
            Anterior
          </button>

          {nextPendingEntry ? (
            <button
              type="button"
              onClick={() => selectExerciseById(nextPendingEntry.exerciseId)}
              className={`flex h-13 items-center justify-center gap-1.5 rounded-2xl text-sm font-bold text-white shadow-sm active:scale-95 ${
                allSetsDoneHere ? 'bg-emerald-600' : 'bg-sky-600'
              }`}
            >
              {allSetsDoneHere ? 'Próximo livre' : 'Pular p/ próximo'}
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowFinishModal(true)}
              className="flex h-13 items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 text-sm font-bold text-white shadow-md active:scale-95"
            >
              <CheckCircle2 className="h-4 w-4" />
              Finalizar Treino
            </button>
          )}
        </div>
      </main>

      {/* Floating Rest Timer Bar */}
      <RestTimerBar
        timer={session.restTimer ?? null}
        swimTomorrow={session.swimTomorrow}
        soundEnabled={settings.soundEnabled}
        vibrationEnabled={settings.vibrationEnabled}
        onToggleSound={onToggleSound}
        onAdjust={handleAdjustRestTimer}
        onDismiss={handleDismissRestTimer}
      />

      {/* Order / Free Jump Drawer */}
      {showOrderDrawer && (
        <div className="fixed inset-0 z-50 flex items-end bg-slate-950/60 backdrop-blur-xs">
          <div className="safe-bottom max-h-[82vh] w-full overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-slate-900">
            <div className="mx-auto max-w-lg">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Ordem Livre — Aparelho Ocupado?
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Toque em qualquer exercício livre para fazer agora e volte depois.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowOrderDrawer(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="max-h-[65vh] space-y-2 overflow-y-auto p-4">
                {session.entries.map((entry, idx) => {
                  const doneCount = entry.sets.filter((s) => s.completed).length;
                  const total = entry.sets.length;
                  const allDone = total > 0 && doneCount === total;
                  const isCurrent = idx === currentIdx;
                  const ex = exercisesById.get(entry.exerciseId);

                  return (
                    <button
                      key={entry.exerciseId}
                      type="button"
                      onClick={() => selectExerciseById(entry.exerciseId)}
                      className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left transition active:scale-[0.99] ${
                        isCurrent
                          ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/40'
                          : allDone
                            ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                            : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                            allDone
                              ? 'bg-emerald-600 text-white'
                              : isCurrent
                                ? 'bg-sky-600 text-white'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {allDone ? <Check className="h-4 w-4" /> : idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {entry.usedPlanB && entry.planBName
                              ? entry.planBName
                              : entry.exerciseName}
                          </p>
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {ex?.block} • {doneCount}/{total} séries
                            {entry.usedPlanB ? ' • 🔄 Plano B' : ''}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Finish Workout & Shoulder Check-in Modal */}
      {showFinishModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-xs sm:items-center sm:p-4">
          <div className="safe-bottom max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Encerrar {workout.shortTitle}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Revise o resumo e faça o check-in rápido dos ombros.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFinishModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Stats grid */}
            <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-slate-50 p-3 text-center dark:bg-slate-800">
                <p className="tabular-nums text-lg font-extrabold text-slate-900 dark:text-white">
                  {formatClock(elapsedSeconds)}
                </p>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Duração
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3 text-center dark:bg-slate-800">
                <p className="tabular-nums text-lg font-extrabold text-sky-600 dark:text-sky-400">
                  {completedExercisesCount}/{session.entries.length}
                </p>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Exercícios
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3 text-center dark:bg-slate-800">
                <p className="tabular-nums text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                  {totalDoneSets}
                </p>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Séries feitas
                </p>
              </div>
            </div>

            {prHighlights.length > 0 && (
              <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
                <p className="flex items-center gap-1.5 font-bold">
                  <Trophy className="h-4 w-4 text-amber-600" />
                  Novas marcas pessoais hoje:
                </p>
                <ul className="mt-1 list-disc pl-5">
                  {prHighlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Shoulder Check-in */}
            <div className="mt-4">
              <p className="mb-2 text-xs font-bold tracking-wide text-slate-700 uppercase dark:text-slate-200">
                Check-in de Ombros pós-treino
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: 'good',
                      label: 'Tranquilo',
                      icon: Smile,
                      activeClass:
                        'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200',
                    },
                    {
                      id: 'mild_fatigue',
                      label: 'Leve cansaço',
                      icon: Meh,
                      activeClass:
                        'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200',
                    },
                    {
                      id: 'pain',
                      label: 'Incômodo',
                      icon: AlertTriangle,
                      activeClass:
                        'border-red-500 bg-red-50 text-red-800 dark:bg-red-950/60 dark:text-red-200',
                    },
                  ] as const
                ).map(({ id, label, icon: Icon, activeClass }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setShoulderStatus(id)}
                    className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 px-2 py-3 text-xs font-bold transition active:scale-95 ${
                      shoulderStatus === id
                        ? activeClass
                        : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    {label}
                  </button>
                ))}
              </div>

              {shoulderStatus === 'pain' && (
                <div className="mt-2.5 rounded-2xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
                  <strong>Alerta de proteção ao nadador:</strong> dor articular pontual nunca deve
                  ser forçada. O app vai segurar sugestões de aumento de carga em superiores na
                  próxima sessão — priorize o manguito (A1/B1) e reduza amplitude/peso se persistir.
                </div>
              )}
            </div>

            {/* Session Note */}
            <div className="mt-4">
              <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                Observação geral do treino (opcional)
              </label>
              <textarea
                rows={2}
                value={sessionNotes}
                onChange={(e) => setSessionNotes(e.target.value)}
                placeholder="Ex.: Academia cheia hoje, energia ótima, braço leve pra nadar amanhã..."
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            {/* Actions */}
            <div className="mt-5 space-y-2">
              <button
                type="button"
                onClick={handleConfirmFinish}
                disabled={totalDoneSets === 0}
                className="flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-sm font-extrabold text-white shadow-md active:scale-95 disabled:opacity-50"
              >
                <CheckCircle2 className="h-5 w-5" />
                {totalDoneSets === 0
                  ? 'Marque ao menos 1 série para salvar'
                  : 'Salvar e Concluir Treino'}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShowFinishModal(false)}
                  className="h-11 rounded-xl bg-slate-100 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Continuar treinando
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Descartar este treino em andamento sem salvar?')) {
                      onDiscardSession();
                    }
                  }}
                  className="flex h-11 items-center justify-center gap-1 rounded-xl bg-red-50 text-xs font-bold text-red-700 dark:bg-red-950/40 dark:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Descartar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
