import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Download, Dumbbell, Home, TrendingUp, X } from 'lucide-react';
import {
  createDefaultSettings,
  db,
  exportFullBackup,
  importJsonData,
  initializeDatabase,
  restoreDefaultWorkouts,
} from './db/database';
import type { AppTab, SwimLog, UserSettings, WorkoutSession, WorkoutTemplate } from './types';
import { createNewSession, getLocalDateKey } from './utils/workoutLogic';
import { ImageZoomModal } from './components/ImageZoomModal';
import { ActiveWorkoutView } from './views/ActiveWorkoutView';
import { GuideView } from './views/GuideView';
import { HistoryView } from './views/HistoryView';
import { TodayView } from './views/TodayView';
import { WorkoutsView } from './views/WorkoutsView';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<AppTab>('today');
  const [workouts, setWorkouts] = useState<WorkoutTemplate[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [swimLogs, setSwimLogs] = useState<SwimLog[]>([]);
  const [settings, setSettings] = useState<UserSettings>(createDefaultSettings);
  const [swimTomorrow, setSwimTomorrow] = useState(false);
  const [activeWorkoutOpen, setActiveWorkoutOpen] = useState(false);

  const [zoomImage, setZoomImage] = useState<{
    src: string;
    title: string;
    subtitle?: string;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installBannerDismissed, setInstallBannerDismissed] = useState(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 2800);
  }, []);

  const reloadAll = useCallback(async () => {
    const [w, s, sw, st] = await Promise.all([
      db.workouts.toArray(),
      db.sessions.toArray(),
      db.swimLogs.toArray(),
      db.settings.get('singleton'),
    ]);
    w.sort((a, b) => a.code.localeCompare(b.code));
    setWorkouts(w);
    setSessions(s);
    setSwimLogs(sw);
    if (st) setSettings(st);
  }, []);

  useEffect(() => {
    initializeDatabase()
      .then(reloadAll)
      .finally(() => setReady(true));
  }, [reloadAll]);

  // Apply light/dark theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const shouldDark =
      settings.theme === 'dark' || (settings.theme === 'system' && prefersDark);
    root.classList.toggle('dark', shouldDark);
  }, [settings.theme]);

  // Capture Android PWA install prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const inProgressSession = useMemo(
    () => sessions.find((s) => s.status === 'in_progress') ?? null,
    [sessions]
  );

  const completedSessions = useMemo(
    () => sessions.filter((s) => s.status === 'completed'),
    [sessions]
  );

  const activeWorkoutTemplate = useMemo(() => {
    if (!inProgressSession) return null;
    return workouts.find((w) => w.id === inProgressSession.workoutId) ?? null;
  }, [inProgressSession, workouts]);

  const handleUpdateSettings = async (patch: Partial<UserSettings>) => {
    const next: UserSettings = { ...settings, ...patch, id: 'singleton' };
    setSettings(next);
    await db.settings.put(next);
  };

  const handleSaveVideoOverride = async (key: string, videoId: string) => {
    const nextOverrides = { ...settings.videoOverrides, [key]: videoId };
    await handleUpdateSettings({ videoOverrides: nextOverrides });
    showToast('Vídeo fixado neste exercício!');
  };

  const handleStartWorkout = async (workout: WorkoutTemplate) => {
    if (inProgressSession) {
      if (inProgressSession.workoutId === workout.id) {
        setActiveWorkoutOpen(true);
        return;
      }
      const confirmReplace = window.confirm(
        `Você já tem "${inProgressSession.workoutTitle}" em andamento. Deseja descartar o anterior e iniciar "${workout.title}"?`
      );
      if (!confirmReplace) return;
      await db.sessions.delete(inProgressSession.id);
    }

    const newSession = createNewSession(workout, completedSessions, swimTomorrow);
    await db.sessions.put(newSession);
    await reloadAll();
    setActiveWorkoutOpen(true);
  };

  const handleUpdateSession = async (nextSession: WorkoutSession) => {
    setSessions((prev) => prev.map((s) => (s.id === nextSession.id ? nextSession : s)));
    await db.sessions.put(nextSession);
  };

  const handleFinishSession = async (finalSession: WorkoutSession) => {
    await db.sessions.put(finalSession);
    setActiveWorkoutOpen(false);
    setSwimTomorrow(false);
    await reloadAll();
    setTab('history');
    showToast('Treino salvo! Cargas atualizadas para a próxima sessão.');
  };

  const handleDiscardSession = async () => {
    if (inProgressSession) {
      await db.sessions.delete(inProgressSession.id);
    }
    setActiveWorkoutOpen(false);
    await reloadAll();
    showToast('Treino em andamento descartado.');
  };

  const handleToggleSwimDay = async (dateKey: string) => {
    const existing = swimLogs.find((l) => l.date === dateKey);
    const nextSwam = !existing?.swam;
    await db.swimLogs.put({ date: dateKey, swam: nextSwam });
    await reloadAll();
  };

  const handleSaveWorkout = async (workout: WorkoutTemplate) => {
    await db.workouts.put(workout);
    await reloadAll();
    showToast(`Treino "${workout.shortTitle}" salvo!`);
  };

  const handleDeleteWorkout = async (workoutId: string) => {
    await db.workouts.delete(workoutId);
    await reloadAll();
    showToast('Treino removido.');
  };

  const handleDeleteSession = async (sessionId: string) => {
    await db.sessions.delete(sessionId);
    await reloadAll();
    showToast('Sessão removida do histórico.');
  };

  const handleExportBackup = async () => {
    const payload = await exportFullBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `swimlift-backup-${getLocalDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON baixado!');
  };

  const handleImportJson = async (jsonText: string) => {
    const result = await importJsonData(jsonText);
    await reloadAll();
    showToast(
      result.kind === 'backup'
        ? 'Backup restaurado com sucesso!'
        : `${result.importedWorkouts} treino(s) importado(s)!`
    );
    return result;
  };

  const handleRestoreDefaults = async () => {
    await restoreDefaultWorkouts();
    await reloadAll();
    showToast('Dia A e Dia B padrão restaurados!');
  };

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      setInstallPrompt(null);
      showToast('SwimLift instalado na tela inicial!');
    }
  };

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-sky-200 border-t-sky-600" />
          <p className="mt-3 text-sm font-bold text-slate-600 dark:text-slate-300">
            Carregando SwimLift...
          </p>
        </div>
      </div>
    );
  }

  // Fullscreen Active Workout Mode
  if (activeWorkoutOpen && inProgressSession && activeWorkoutTemplate) {
    return (
      <>
        <ActiveWorkoutView
          session={inProgressSession}
          workout={activeWorkoutTemplate}
          completedSessions={completedSessions}
          settings={settings}
          onUpdateSession={handleUpdateSession}
          onFinishSession={handleFinishSession}
          onDiscardSession={handleDiscardSession}
          onSaveVideoOverride={handleSaveVideoOverride}
          onToggleSound={() => handleUpdateSettings({ soundEnabled: !settings.soundEnabled })}
          onOpenZoom={(src, title) => setZoomImage({ src, title })}
        />
        {zoomImage && (
          <ImageZoomModal
            src={zoomImage.src}
            title={zoomImage.title}
            subtitle={zoomImage.subtitle}
            onClose={() => setZoomImage(null)}
          />
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-24 dark:bg-slate-950">
      {/* Main container centered for mobile ergonomics */}
      <div className="mx-auto max-w-lg px-4 pt-3">
        {/* Android PWA Install Banner */}
        {installPrompt && !installBannerDismissed && (
          <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 dark:border-sky-900 dark:bg-sky-950/60">
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-sky-900 dark:text-sky-200">
                Instalar SwimLift no Android
              </p>
              <p className="text-[11px] text-sky-700 dark:text-sky-300">
                Ícone na tela inicial + uso offline na Pratique
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={handleInstallPwa}
                className="inline-flex h-8 items-center gap-1 rounded-xl bg-sky-600 px-3 text-xs font-bold text-white"
              >
                <Download className="h-3.5 w-3.5" />
                Instalar
              </button>
              <button
                type="button"
                onClick={() => setInstallBannerDismissed(true)}
                className="flex h-8 w-8 items-center justify-center rounded-xl text-sky-700 dark:text-sky-300"
                aria-label="Dispensar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {tab === 'today' && (
          <TodayView
            workouts={workouts}
            completedSessions={completedSessions}
            inProgressSession={inProgressSession}
            swimLogs={swimLogs}
            settings={settings}
            swimTomorrow={swimTomorrow}
            onToggleSwimTomorrow={setSwimTomorrow}
            onStartWorkout={handleStartWorkout}
            onResumeSession={() => setActiveWorkoutOpen(true)}
            onToggleSwimDay={handleToggleSwimDay}
            onUpdateSettings={handleUpdateSettings}
            onOpenZoom={(src, title, subtitle) => setZoomImage({ src, title, subtitle })}
          />
        )}

        {tab === 'workouts' && (
          <WorkoutsView
            workouts={workouts}
            onStartWorkout={handleStartWorkout}
            onSaveWorkout={handleSaveWorkout}
            onDeleteWorkout={handleDeleteWorkout}
            onExportBackup={handleExportBackup}
            onImportJson={handleImportJson}
            onRestoreDefaults={handleRestoreDefaults}
            onOpenZoom={(src, title, subtitle) => setZoomImage({ src, title, subtitle })}
          />
        )}

        {tab === 'guide' && (
          <GuideView
            workouts={workouts}
            completedSessions={completedSessions}
            settings={settings}
            onSaveVideoOverride={handleSaveVideoOverride}
            onOpenZoom={(src, title, subtitle) => setZoomImage({ src, title, subtitle })}
          />
        )}

        {tab === 'history' && (
          <HistoryView
            workouts={workouts}
            completedSessions={completedSessions}
            settings={settings}
            onDeleteSession={handleDeleteSession}
            onUpdateSettings={handleUpdateSettings}
          />
        )}
      </div>

      {/* Bottom Tab Navigation (1-Hand Ergonomics) */}
      <nav
        aria-label="Navegação principal"
        className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95"
      >
        <div className="mx-auto grid max-w-lg grid-cols-4 px-2 pt-1.5">
          {(
            [
              { id: 'today', label: 'Hoje', icon: Home },
              { id: 'workouts', label: 'Treinos', icon: Dumbbell },
              { id: 'guide', label: 'Guia', icon: BookOpen },
              { id: 'history', label: 'Histórico', icon: TrendingUp },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`flex flex-col items-center justify-center gap-1 rounded-2xl py-2 text-[11px] font-bold transition active:scale-95 ${
                  active
                    ? 'text-sky-600 dark:text-sky-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition ${
                    active ? 'bg-sky-100 dark:bg-sky-950' : ''
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                {label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast feedback */}
      {toast && (
        <div className="fixed right-4 bottom-24 left-4 z-50 mx-auto max-w-sm rounded-2xl bg-slate-900 px-4 py-3 text-center text-xs font-bold text-white shadow-xl dark:bg-sky-600">
          {toast}
        </div>
      )}

      {/* Zoom Modal */}
      {zoomImage && (
        <ImageZoomModal
          src={zoomImage.src}
          title={zoomImage.title}
          subtitle={zoomImage.subtitle}
          onClose={() => setZoomImage(null)}
        />
      )}
    </div>
  );
}
export default App;
