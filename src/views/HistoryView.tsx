import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpCircle,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  Meh,
  Smile,
  Target,
  Trash2,
  TrendingUp,
  Trophy,
  Waves,
} from 'lucide-react';
import { PROGRESSION_PLAN } from '../data/defaultPlan';
import type {
  ExerciseDefinition,
  ShoulderStatus,
  UserSettings,
  WorkoutSession,
  WorkoutTemplate,
} from '../types';
import {
  formatClock,
  formatDateFullPt,
  formatDateShortPt,
  formatWeightDisplay,
  getExerciseHistory,
  getExerciseSummary,
  getHistoryKey,
  getProgramWeekInfo,
} from '../utils/workoutLogic';

interface HistoryViewProps {
  workouts: WorkoutTemplate[];
  completedSessions: WorkoutSession[];
  settings: UserSettings;
  onDeleteSession: (sessionId: string) => Promise<void>;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
}

function ShoulderBadge({ status }: { status?: ShoulderStatus }) {
  if (status === 'pain') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700 dark:bg-red-950 dark:text-red-300">
        <AlertTriangle className="h-3 w-3" />
        Incômodo
      </span>
    );
  }
  if (status === 'mild_fatigue') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
        <Meh className="h-3 w-3" />
        Leve cansaço
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
      <Smile className="h-3 w-3" />
      Ombro OK
    </span>
  );
}

export function HistoryView({
  workouts,
  completedSessions,
  settings,
  onDeleteSession,
  onUpdateSettings,
}: HistoryViewProps) {
  const [subTab, setSubTab] = useState<'loads' | 'sessions' | 'plan'>('loads');
  const [expandedExerciseKey, setExpandedExerciseKey] = useState<string | null>(null);
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);

  const sortedSessions = useMemo(
    () =>
      [...completedSessions]
        .filter((s) => s.status === 'completed')
        .sort(
          (a, b) =>
            new Date(b.finishedAt ?? b.startedAt).getTime() -
            new Date(a.finishedAt ?? a.startedAt).getTime()
        ),
    [completedSessions]
  );

  // Build unique exercise rows (main + any Plan B that has recorded sessions)
  const trackedExercises = useMemo(() => {
    const rows: {
      key: string;
      workoutCode: string;
      workoutColor: string;
      exercise: ExerciseDefinition;
      usedPlanB: boolean;
      displayName: string;
    }[] = [];

    const seenKeys = new Set<string>();

    for (const w of workouts) {
      for (const ex of [...w.exercises].sort((a, b) => a.order - b.order)) {
        const mainKey = getHistoryKey(ex.id, false);
        if (!seenKeys.has(mainKey)) {
          seenKeys.add(mainKey);
          rows.push({
            key: mainKey,
            workoutCode: w.code,
            workoutColor: w.themeColor,
            exercise: ex,
            usedPlanB: false,
            displayName: ex.name,
          });
        }
        if (ex.planB) {
          const planBKey = getHistoryKey(ex.id, true);
          const planBHistory = getExerciseHistory(sortedSessions, planBKey);
          if (planBHistory.length > 0 && !seenKeys.has(planBKey)) {
            seenKeys.add(planBKey);
            rows.push({
              key: planBKey,
              workoutCode: w.code,
              workoutColor: '#7C3AED',
              exercise: ex,
              usedPlanB: true,
              displayName: `${ex.planB.name} (Plano B)`,
            });
          }
        }
      }
    }
    return rows;
  }, [workouts, sortedSessions]);

  const programWeek = getProgramWeekInfo(settings.programStartDate);

  return (
    <div className="space-y-4 pb-6">
      <header className="pt-1">
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
          Histórico & Cargas
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {sortedSessions.length} treino{sortedSessions.length === 1 ? '' : 's'} registrado
          {sortedSessions.length === 1 ? '' : 's'} • Sua base de evolução na Pratique
        </p>
      </header>

      {/* Sub-tabs */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-200/70 p-1 dark:bg-slate-800">
        {(
          [
            { id: 'loads', label: 'Minhas Cargas', icon: Dumbbell },
            { id: 'sessions', label: 'Sessões', icon: Calendar },
            { id: 'plan', label: '4 Semanas', icon: Target },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`flex h-10 items-center justify-center gap-1 rounded-xl text-[11px] font-bold transition ${
              subTab === id
                ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-700 dark:text-sky-300'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Sub-tab 1: My Loads per Exercise */}
      {subTab === 'loads' && (
        <div className="space-y-2.5">
          {trackedExercises.map(
            ({ key, workoutCode, workoutColor, exercise, usedPlanB, displayName }) => {
              const summary = getExerciseSummary(sortedSessions, exercise, usedPlanB);
              const history = getExerciseHistory(sortedSessions, key);
              const expanded = expandedExerciseKey === key;

              // Bar chart values (chronological oldest -> newest, last 8 sessions)
              const chartPoints = [...history].slice(0, 8).reverse();
              const maxChartVal = Math.max(
                1,
                ...chartPoints.map((p) => (exercise.timed ? (p.bestDuration ?? 0) : (p.topWeight ?? 0)))
              );

              return (
                <article
                  key={key}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedExerciseKey(expanded ? null : key)}
                    className="flex w-full items-center justify-between gap-3 p-3.5 text-left"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-black text-white"
                        style={{ backgroundColor: workoutColor }}
                      >
                        {usedPlanB ? 'B' : workoutCode}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                          {displayName}
                        </p>
                        {summary.lastPoint ? (
                          <p className="mt-0.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
                            {exercise.timed
                              ? `Última (${formatDateShortPt(summary.lastPoint.date)}): ${summary.lastPoint.sets
                                  .map((s) => `${s.durationSeconds ?? 0}s`)
                                  .join(', ')}`
                              : `Última (${formatDateShortPt(summary.lastPoint.date)}): ${formatWeightDisplay(
                                  summary.lastPoint.topWeight,
                                  summary.lastPoint.loadUnit
                                )} • ${summary.lastPoint.repsList.join(', ')} reps`}
                          </p>
                        ) : (
                          <p className="mt-0.5 text-xs text-slate-400">
                            Ainda sem carga registrada
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {summary.progressionMessage && !summary.blockedByShoulder && (
                        <ArrowUpCircle
                          className="h-4 w-4 text-emerald-500"
                          aria-label="Pronto para progredir"
                        />
                      )}
                      {expanded ? (
                        <ChevronUp className="h-4 w-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {expanded && (
                    <div className="space-y-3 border-t border-slate-100 p-3.5 pt-3 dark:border-slate-800">
                      {history.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          Assim que você concluir este exercício em um treino, a última carga e a
                          evolução aparecerão aqui.
                        </p>
                      ) : (
                        <>
                          {/* PR + Progression banner */}
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="inline-flex items-center gap-1 rounded-xl bg-amber-50 px-2.5 py-1 font-bold text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                              <Trophy className="h-3.5 w-3.5 text-amber-500" />
                              Melhor marca:{' '}
                              {exercise.timed
                                ? `${summary.prDuration ?? 0}s`
                                : formatWeightDisplay(
                                    summary.prWeight,
                                    summary.lastPoint?.loadUnit ?? exercise.loadUnit
                                  )}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1 font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              <TrendingUp className="h-3.5 w-3.5 text-sky-600" />
                              {summary.totalSessions} sess{summary.totalSessions === 1 ? 'ão' : 'ões'}
                            </span>
                          </div>

                          {summary.progressionMessage && (
                            <p
                              className={`rounded-xl p-2.5 text-xs font-semibold ${
                                summary.blockedByShoulder
                                  ? 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-200'
                                  : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                              }`}
                            >
                              {summary.progressionMessage}
                            </p>
                          )}

                          {/* Simple Bar Chart */}
                          {chartPoints.length >= 2 && (
                            <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
                              <p className="mb-2 text-[10px] font-bold tracking-wide text-slate-400 uppercase">
                                Evolução ({exercise.timed ? 'segundos' : 'carga máxima'})
                              </p>
                              <div className="flex h-24 items-end gap-2">
                                {chartPoints.map((pt) => {
                                  const val = exercise.timed
                                    ? (pt.bestDuration ?? 0)
                                    : (pt.topWeight ?? 0);
                                  const pct = Math.max(12, Math.round((val / maxChartVal) * 100));
                                  return (
                                    <div
                                      key={pt.sessionId}
                                      className="flex flex-1 flex-col items-center gap-1"
                                    >
                                      <span className="tabular-nums text-[10px] font-bold text-slate-700 dark:text-slate-200">
                                        {val}
                                      </span>
                                      <div className="flex h-14 w-full items-end">
                                        <div
                                          className="w-full rounded-t-lg bg-sky-500 transition-all"
                                          style={{ height: `${pct}%` }}
                                        />
                                      </div>
                                      <span className="text-[9px] text-slate-400">
                                        {formatDateShortPt(pt.date)}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Chronological Log */}
                          <div className="space-y-1.5">
                            {history.slice(0, 6).map((pt) => (
                              <div
                                key={pt.sessionId}
                                className="flex items-start justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/50"
                              >
                                <div>
                                  <span className="font-bold text-slate-700 dark:text-slate-200">
                                    {formatDateShortPt(pt.date)}
                                  </span>
                                  {pt.note && (
                                    <p className="text-[11px] text-slate-500 italic">“{pt.note}”</p>
                                  )}
                                </div>
                                <span className="tabular-nums text-right font-semibold text-slate-800 dark:text-slate-100">
                                  {exercise.timed
                                    ? pt.sets.map((s) => `${s.durationSeconds ?? 0}s`).join(' • ')
                                    : `${formatWeightDisplay(pt.topWeight, pt.loadUnit)} (${pt.repsList.join('/')})`}
                                </span>
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </article>
              );
            }
          )}
        </div>
      )}

      {/* Sub-tab 2: Completed Sessions */}
      {subTab === 'sessions' && (
        <div className="space-y-2.5">
          {sortedSessions.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
              <Calendar className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-2 text-sm font-bold text-slate-700 dark:text-slate-200">
                Nenhum treino finalizado ainda
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Complete seu primeiro treino na Pratique para ver aqui o histórico completo.
              </p>
            </div>
          ) : (
            sortedSessions.map((session) => {
              const expanded = expandedSessionId === session.id;
              const doneSets = session.entries.reduce(
                (acc, e) => acc + e.sets.filter((s) => s.completed).length,
                0
              );
              return (
                <article
                  key={session.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedSessionId(expanded ? null : session.id)}
                    className="flex w-full items-start justify-between gap-3 p-3.5 text-left"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-black text-white"
                        style={{ backgroundColor: session.workoutThemeColor }}
                      >
                        {session.workoutCode}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                          {session.workoutTitle}
                        </p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>{formatDateFullPt(session.finishedAt ?? session.startedAt)}</span>
                          {session.durationSeconds && (
                            <span className="inline-flex items-center gap-0.5">
                              <Clock className="h-3 w-3" />
                              {formatClock(session.durationSeconds)}
                            </span>
                          )}
                          <span>
                            {doneSets} {doneSets === 1 ? 'série' : 'séries'}
                          </span>
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <ShoulderBadge status={session.shoulderStatus} />
                          {session.swimTomorrow && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                              <Waves className="h-3 w-3" />
                              Véspera Piscina
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {expanded ? (
                      <ChevronUp className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
                    ) : (
                      <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
                    )}
                  </button>

                  {expanded && (
                    <div className="space-y-2 border-t border-slate-100 p-3.5 pt-3 dark:border-slate-800">
                      {session.notes && (
                        <p className="rounded-xl bg-slate-50 p-2.5 text-xs text-slate-600 italic dark:bg-slate-800 dark:text-slate-300">
                          “{session.notes}”
                        </p>
                      )}

                      {session.entries.map((entry) => {
                        const completedSets = entry.sets.filter((s) => s.completed);
                        if (completedSets.length === 0) return null;
                        return (
                          <div
                            key={entry.exerciseId}
                            className="rounded-xl bg-slate-50 p-2.5 text-xs dark:bg-slate-800/60"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-slate-900 dark:text-white">
                                {entry.usedPlanB && entry.planBName
                                  ? `${entry.planBName} (Plano B)`
                                  : entry.exerciseName}
                              </span>
                            </div>
                            <p className="tabular-nums mt-1 text-slate-600 dark:text-slate-300">
                              {completedSets
                                .map((s) =>
                                  s.durationSeconds
                                    ? `S${s.setNumber}: ${s.durationSeconds}s`
                                    : `S${s.setNumber}: ${formatWeightDisplay(s.weight, s.loadUnit)} × ${s.reps ?? 0}`
                                )
                                .join('  •  ')}
                            </p>
                            {entry.note && (
                              <p className="mt-1 text-[11px] text-slate-500 italic">
                                Nota: {entry.note}
                              </p>
                            )}
                          </div>
                        );
                      })}

                      <div className="pt-1 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm('Apagar esta sessão do histórico?')) {
                              onDeleteSession(session.id);
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-red-600 active:bg-red-50 dark:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Excluir registro
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Sub-tab 3: 4-Week Progression Plan */}
      {subTab === 'plan' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                Início do seu ciclo (Semana 1)
              </p>
              <p className="text-sm font-extrabold text-sky-700 dark:text-sky-300">
                Você está na Semana {programWeek.weekNumber}
              </p>
            </div>
            <input
              type="date"
              value={settings.programStartDate}
              onChange={(e) => {
                if (e.target.value) onUpdateSettings({ programStartDate: e.target.value });
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          {PROGRESSION_PLAN.map((step, idx) => {
            const isCurrent =
              (idx < 3 && programWeek.weekNumber === idx + 1) ||
              (idx === 3 && programWeek.weekNumber >= 4);
            return (
              <div
                key={step.week}
                className={`rounded-2xl border p-4 ${
                  isCurrent
                    ? 'border-sky-500 bg-sky-50/70 shadow-xs dark:bg-sky-950/40'
                    : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold tracking-wide text-sky-700 uppercase dark:text-sky-300">
                    {step.week}
                  </span>
                  {isCurrent && (
                    <span className="rounded-full bg-sky-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                      FASE ATUAL
                    </span>
                  )}
                </div>
                <h3 className="mt-1 text-sm font-extrabold text-slate-900 dark:text-white">
                  {step.goal}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {step.guidance}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
