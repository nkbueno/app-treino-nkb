import { useState } from 'react';
import {
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Dumbbell,
  Image as ImageIcon,
  Moon,
  Play,
  Settings2,
  Sun,
  Timer,
  Vibrate,
  Volume2,
  Waves,
  Zap,
} from 'lucide-react';
import { HERO_IMAGE, PLAN_VERSION, resolveAssetUrl, WEEKLY_TEMPLATE } from '../data/defaultPlan';
import type { SwimLog, UserSettings, WorkoutSession, WorkoutTemplate } from '../types';
import {
  formatDateShortPt,
  getCurrentWeekDates,
  getLocalDateKey,
  getProgramWeekInfo,
  getSuggestedNextWorkout,
} from '../utils/workoutLogic';

interface TodayViewProps {
  workouts: WorkoutTemplate[];
  completedSessions: WorkoutSession[];
  inProgressSession: WorkoutSession | null;
  swimLogs: SwimLog[];
  settings: UserSettings;
  swimTomorrow: boolean;
  onToggleSwimTomorrow: (next: boolean) => void;
  onStartWorkout: (workout: WorkoutTemplate) => void;
  onResumeSession: () => void;
  onToggleSwimDay: (dateKey: string) => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onOpenZoom: (src: string, title: string, subtitle?: string) => void;
}

export function TodayView({
  workouts,
  completedSessions,
  inProgressSession,
  swimLogs,
  settings,
  swimTomorrow,
  onToggleSwimTomorrow,
  onStartWorkout,
  onResumeSession,
  onToggleSwimDay,
  onUpdateSettings,
  onOpenZoom,
}: TodayViewProps) {
  const [showQuickSettings, setShowQuickSettings] = useState(false);

  const { workout: suggestedWorkout, lastSession, hoursSinceLast, isRecovered48h } =
    getSuggestedNextWorkout(workouts, completedSessions);

  const weekDates = getCurrentWeekDates();
  const programWeek = getProgramWeekInfo(settings.programStartDate);

  const swimSet = new Set(swimLogs.filter((l) => l.swam).map((l) => l.date));
  const gymByDate = new Map<string, string>();
  for (const s of completedSessions) {
    if (s.status === 'completed') {
      const key = getLocalDateKey(new Date(s.finishedAt ?? s.startedAt));
      gymByDate.set(key, s.workoutCode);
    }
  }

  const otherWorkouts = workouts.filter((w) => w.id !== suggestedWorkout?.id);
  const heroUrl = resolveAssetUrl(HERO_IMAGE);
  const isDark =
    settings.theme === 'dark' ||
    (settings.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const infographicWorkouts = workouts.filter((w) => Boolean(w.infographicImage));

  return (
    <div className="space-y-4 pb-6">
      {/* Top App Bar */}
      <header className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-600 to-teal-600 text-white shadow-sm">
            <Waves className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg leading-none font-extrabold tracking-tight text-slate-900 dark:text-white">
              SwimLift
            </h1>
            <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              Pratique • {programWeek.step.week} • v{PLAN_VERSION}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onUpdateSettings({ theme: isDark ? 'light' : 'dark' })}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 active:scale-95 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
            aria-label="Alternar tema claro/escuro"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setShowQuickSettings((v) => !v)}
            className={`flex h-10 w-10 items-center justify-center rounded-xl border active:scale-95 ${
              showQuickSettings
                ? 'border-sky-500 bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300'
                : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
            }`}
            aria-label="Preferências de treino"
          >
            <Settings2 className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Quick Preferences Panel */}
      {showQuickSettings && (
        <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="mb-2.5 text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            Preferências na Academia (Android)
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onUpdateSettings({ keepScreenOn: !settings.keepScreenOn })}
              className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 text-[11px] font-bold ${
                settings.keepScreenOn
                  ? 'border-sky-500 bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-200'
                  : 'border-slate-200 text-slate-500 dark:border-slate-700'
              }`}
            >
              <Zap className="h-4 w-4" />
              Tela acesa
              <span className="text-[10px] font-medium">
                {settings.keepScreenOn ? 'Ligado' : 'Off'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ vibrationEnabled: !settings.vibrationEnabled })}
              className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 text-[11px] font-bold ${
                settings.vibrationEnabled
                  ? 'border-sky-500 bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-200'
                  : 'border-slate-200 text-slate-500 dark:border-slate-700'
              }`}
            >
              <Vibrate className="h-4 w-4" />
              Vibração
              <span className="text-[10px] font-medium">
                {settings.vibrationEnabled ? 'Ligado' : 'Off'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
              className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 text-[11px] font-bold ${
                settings.soundEnabled
                  ? 'border-sky-500 bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-200'
                  : 'border-slate-200 text-slate-500 dark:border-slate-700'
              }`}
            >
              <Volume2 className="h-4 w-4" />
              Beep timer
              <span className="text-[10px] font-medium">
                {settings.soundEnabled ? 'Ligado' : 'Mudo'}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* Resume In-Progress Banner */}
      {inProgressSession && (
        <button
          type="button"
          onClick={onResumeSession}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-amber-400 bg-amber-50 p-3.5 text-left shadow-sm active:scale-[0.99] dark:border-amber-600 dark:bg-amber-950/50"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
              <Timer className="h-6 w-6" />
            </span>
            <div>
              <p className="text-xs font-extrabold tracking-wide text-amber-800 uppercase dark:text-amber-300">
                Treino em andamento
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {inProgressSession.workoutTitle}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {inProgressSession.entries.filter((e) => e.sets.every((s) => s.completed)).length}/
                {inProgressSession.entries.length} exercícios concluídos
              </p>
            </div>
          </div>
          <span className="rounded-xl bg-amber-600 px-3 py-2 text-xs font-bold text-white">
            Continuar
          </span>
        </button>
      )}

      {/* Primary Card: Next Suggested Workout */}
      {suggestedWorkout && (
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {heroUrl && (
            <div className="relative h-32 w-full overflow-hidden bg-sky-50">
              <img
                src={heroUrl}
                alt="Biomecânica da natação"
                className="h-full w-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
              <div className="absolute right-3.5 bottom-2.5 left-3.5 flex items-end justify-between gap-2">
                <span
                  className="rounded-full px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-white uppercase shadow-xs"
                  style={{ backgroundColor: suggestedWorkout.themeColor }}
                >
                  Próximo Treino • Dia {suggestedWorkout.code}
                </span>
                {hoursSinceLast !== null && (
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold backdrop-blur-xs ${
                      isRecovered48h
                        ? 'bg-emerald-500/90 text-white'
                        : 'bg-amber-500/90 text-white'
                    }`}
                  >
                    {isRecovered48h
                      ? `✅ Recuperado (${Math.floor(hoursSinceLast / 24)}d)`
                      : `⏳ Há ${Math.max(1, Math.round(hoursSinceLast))}h (ideal ≥48h)`}
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="p-4">
            <h2 className="text-xl leading-tight font-extrabold text-slate-900 dark:text-white">
              {suggestedWorkout.title}
            </h2>
            {suggestedWorkout.poolFocus && (
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {suggestedWorkout.poolFocus}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
                <Dumbbell className="h-3.5 w-3.5 text-sky-600" />
                {suggestedWorkout.exercises.length} exercícios
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
                <Clock className="h-3.5 w-3.5 text-teal-600" />~{suggestedWorkout.estimatedMinutes}{' '}
                min
              </span>
              {lastSession && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Último: Dia {lastSession.workoutCode} (
                  {formatDateShortPt(lastSession.finishedAt ?? lastSession.startedAt)})
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => onStartWorkout(suggestedWorkout)}
              style={{ backgroundColor: suggestedWorkout.themeColor }}
              className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-base font-extrabold text-white shadow-md transition active:scale-[0.98]"
            >
              <Play className="h-5 w-5 fill-white" />
              Iniciar Dia {suggestedWorkout.code} na Pratique
            </button>

            {otherWorkouts.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Ou fazer hoje:
                </span>
                {otherWorkouts.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => onStartWorkout(w)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: w.themeColor }}
                    />
                    Dia {w.code} — {w.shortTitle}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Toggle: "Vou nadar amanhã?" */}
      <section
        className={`rounded-2xl border p-4 transition ${
          swimTomorrow
            ? 'border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40'
            : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                swimTomorrow
                  ? 'bg-amber-500 text-white'
                  : 'bg-sky-50 text-sky-600 dark:bg-sky-950 dark:text-sky-300'
              }`}
            >
              <Waves className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                Vou nadar amanhã?
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                {swimTomorrow
                  ? 'RIR 1–2 ativado: o app lembrará você de parar 1–2 reps antes da falha para não travar a braçada.'
                  : 'Ative na véspera de piscina para manter alertas visuais de RIR 1–2 durante o treino.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={swimTomorrow}
            onClick={() => onToggleSwimTomorrow(!swimTomorrow)}
            className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${
              swimTomorrow ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`absolute top-1 left-1 h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${
                swimTomorrow ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Weekly Rhythm (Seg-Dom) */}
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarCheck2 className="h-4 w-4 text-sky-600" />
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Sua Semana (Piscina & Pratique)
            </h3>
          </div>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Toque p/ marcar 🏊
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {weekDates.map((d, idx) => {
            const template = WEEKLY_TEMPLATE[idx];
            const swam = swimSet.has(d.dateKey);
            const gymCode = gymByDate.get(d.dateKey);

            return (
              <button
                key={d.dateKey}
                type="button"
                onClick={() => onToggleSwimDay(d.dateKey)}
                className={`flex flex-col items-center rounded-2xl border px-1 py-2 text-center transition active:scale-95 ${
                  d.isToday
                    ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/40'
                    : 'border-slate-100 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40'
                }`}
              >
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                  {d.dayShort}
                </span>
                <span
                  className={`tabular-nums mt-0.5 text-xs font-extrabold ${
                    d.isToday ? 'text-sky-700 dark:text-sky-300' : 'text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {d.dayNumber}
                </span>

                <div className="mt-1.5 flex min-h-6 flex-col items-center justify-center gap-0.5">
                  {gymCode && (
                    <span className="rounded-md bg-emerald-600 px-1.5 py-0.5 text-[9px] font-black text-white">
                      {gymCode}
                    </span>
                  )}
                  {swam && (
                    <span className="text-xs leading-none" title="Natação concluída">
                      🏊
                    </span>
                  )}
                  {!gymCode && !swam && (
                    <span className="text-[9px] font-medium text-slate-400">
                      {template?.type === 'pool'
                        ? 'Água'
                        : template?.type === 'gym_a'
                          ? 'A'
                          : template?.type === 'gym_b'
                            ? 'B'
                            : 'Off'}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <p className="mt-2.5 text-[11px] text-slate-500 dark:text-slate-400">
          Foco atual ({programWeek.step.week}):{' '}
          <strong className="text-slate-700 dark:text-slate-200">{programWeek.step.goal}</strong> —{' '}
          {programWeek.step.guidance}
        </p>
      </section>

      {/* Quick Infographics Shortcut */}
      {infographicWorkouts.length > 0 && (
        <section className="space-y-2">
          <h3 className="px-1 text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            Infográficos Completos (Zoom Offline)
          </h3>
          <div className="grid grid-cols-2 gap-2.5">
            {infographicWorkouts.map((w) => {
              const url = resolveAssetUrl(w.infographicImage);
              if (!url) return null;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onOpenZoom(url, w.title, 'Pôster completo — toque para ampliar')}
                  className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 text-left shadow-2xs active:scale-95 dark:border-slate-800 dark:bg-slate-900"
                >
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                    style={{ backgroundColor: w.themeColor }}
                  >
                    <ImageIcon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                      Pôster Dia {w.code}
                    </p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {w.shortTitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
