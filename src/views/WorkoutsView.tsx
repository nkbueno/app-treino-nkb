import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  Dumbbell,
  Edit3,
  FileJson,
  Image as ImageIcon,
  Play,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { resolveAssetUrl } from '../data/defaultPlan';
import type { ExerciseDefinition, LoadUnit, WorkoutTemplate } from '../types';
import { getLoadUnitLabel } from '../utils/workoutLogic';
import { extractYouTubeId } from '../utils/youtube';

interface WorkoutsViewProps {
  workouts: WorkoutTemplate[];
  onStartWorkout: (workout: WorkoutTemplate) => void;
  onSaveWorkout: (workout: WorkoutTemplate) => Promise<void>;
  onDeleteWorkout: (workoutId: string) => Promise<void>;
  onExportBackup: () => Promise<void>;
  onImportJson: (jsonText: string) => Promise<{ importedWorkouts: number; importedSessions: number; kind: 'backup' | 'workouts' }>;
  onRestoreDefaults: () => Promise<void>;
  onOpenZoom: (src: string, title: string, subtitle?: string) => void;
}

const THEME_PRESETS = ['#0284C7', '#0D9488', '#4F46E5', '#D97706', '#DC2626', '#059669'];

function createBlankExercise(order: number): ExerciseDefinition {
  return {
    id: `ex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    order,
    block: 'Força Principal',
    name: '',
    muscles: '',
    sets: 3,
    repsLabel: '10–12',
    repMin: 10,
    repMax: 12,
    unilateral: false,
    timed: false,
    restSeconds: 60,
    loadUnit: 'placas',
    isUpgrade: false,
    videoSearchQuery: '',
    equipmentPratique: '',
    howTo: '',
    beginnerTip: '',
  };
}

function createBlankWorkout(nextIndex: number): WorkoutTemplate {
  const code = String.fromCharCode(65 + Math.min(25, nextIndex));
  return {
    id: `workout_${Date.now()}`,
    code,
    title: `DIA ${code} — Novo Treino`,
    shortTitle: `Treino ${code}`,
    themeColor: THEME_PRESETS[nextIndex % THEME_PRESETS.length],
    estimatedMinutes: 45,
    poolFocus: '',
    muscleTags: [],
    activeInRotation: true,
    isDefault: false,
    exercises: [],
    updatedAt: new Date().toISOString(),
  };
}

export function WorkoutsView({
  workouts,
  onStartWorkout,
  onSaveWorkout,
  onDeleteWorkout,
  onExportBackup,
  onImportJson,
  onRestoreDefaults,
  onOpenZoom,
}: WorkoutsViewProps) {
  const [editingWorkout, setEditingWorkout] = useState<WorkoutTemplate | null>(null);
  const [editingExerciseIdx, setEditingExerciseIdx] = useState<number | null>(null);
  const [exerciseDraft, setExerciseDraft] = useState<ExerciseDefinition | null>(null);
  const [youtubeInput, setYoutubeInput] = useState('');
  const [planBEnabled, setPlanBEnabled] = useState(false);
  const [showLibraryPicker, setShowLibraryPicker] = useState(false);

  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState('');
  const [importFeedback, setImportFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(
    null
  );

  const libraryPool = useMemo(() => {
    const seen = new Map<string, ExerciseDefinition>();
    for (const w of workouts) {
      for (const ex of w.exercises) {
        if (!seen.has(ex.id)) seen.set(ex.id, ex);
      }
    }
    return Array.from(seen.values());
  }, [workouts]);

  const handleDuplicate = async (w: WorkoutTemplate) => {
    const nextCode = String.fromCharCode(65 + Math.min(25, workouts.length));
    const copy: WorkoutTemplate = {
      ...w,
      id: `workout_${Date.now()}`,
      code: nextCode,
      title: `${w.title} (Cópia)`,
      shortTitle: `${w.shortTitle} (${nextCode})`,
      isDefault: false,
      updatedAt: new Date().toISOString(),
      exercises: w.exercises.map((ex, i) => ({ ...ex, order: i + 1 })),
    };
    await onSaveWorkout(copy);
  };

  const openExerciseForm = (ex: ExerciseDefinition, idx: number | null) => {
    setEditingExerciseIdx(idx);
    setExerciseDraft({ ...ex, planB: ex.planB ? { ...ex.planB } : undefined });
    setYoutubeInput(ex.youtubeVideoId ?? '');
    setPlanBEnabled(Boolean(ex.planB?.name));
  };

  const handleCommitExerciseDraft = () => {
    if (!editingWorkout || !exerciseDraft) return;
    const trimmedName = exerciseDraft.name.trim();
    if (!trimmedName) return;

    const extractedVideo = extractYouTubeId(youtubeInput) ?? undefined;
    const repsLabel = exerciseDraft.timed
      ? `${exerciseDraft.repMin}–${exerciseDraft.repMax} seg`
      : exerciseDraft.repMin === exerciseDraft.repMax
        ? `${exerciseDraft.repMin}${exerciseDraft.unilateral ? ' cada lado' : ''}`
        : `${exerciseDraft.repMin}–${exerciseDraft.repMax}${
            exerciseDraft.unilateral ? ' cada lado' : ''
          }`;

    const finalized: ExerciseDefinition = {
      ...exerciseDraft,
      name: trimmedName,
      repsLabel,
      youtubeVideoId: extractedVideo,
      videoSearchQuery:
        exerciseDraft.videoSearchQuery.trim() || `${trimmedName} execução correta`,
      equipmentPratique:
        exerciseDraft.equipmentPratique.trim() || 'Consultar aparelho na Pratique',
      howTo:
        exerciseDraft.howTo.trim() ||
        'Execute com movimento controlado (1s firme, 2–3s na volta).',
      beginnerTip:
        exerciseDraft.beginnerTip.trim() || 'Comece com carga leve até dominar o movimento.',
      planB:
        planBEnabled && exerciseDraft.planB?.name?.trim()
          ? {
              ...exerciseDraft.planB,
              name: exerciseDraft.planB.name.trim(),
              muscles: exerciseDraft.planB.muscles.trim() || exerciseDraft.muscles,
              videoSearchQuery:
                exerciseDraft.planB.videoSearchQuery.trim() ||
                `${exerciseDraft.planB.name.trim()} execução correta`,
            }
          : undefined,
    };

    const nextExercises = [...editingWorkout.exercises];
    if (editingExerciseIdx === null) {
      nextExercises.push({ ...finalized, order: nextExercises.length + 1 });
    } else {
      nextExercises[editingExerciseIdx] = { ...finalized, order: editingExerciseIdx + 1 };
    }

    setEditingWorkout({
      ...editingWorkout,
      exercises: nextExercises.map((e, i) => ({ ...e, order: i + 1 })),
    });
    setExerciseDraft(null);
    setEditingExerciseIdx(null);
  };

  const handleMoveExercise = (idx: number, direction: -1 | 1) => {
    if (!editingWorkout) return;
    const target = idx + direction;
    if (target < 0 || target >= editingWorkout.exercises.length) return;
    const copy = [...editingWorkout.exercises];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setEditingWorkout({
      ...editingWorkout,
      exercises: copy.map((e, i) => ({ ...e, order: i + 1 })),
    });
  };

  const handleAddFromLibrary = (ex: ExerciseDefinition) => {
    if (!editingWorkout) return;
    const nextExercises = [
      ...editingWorkout.exercises,
      { ...ex, order: editingWorkout.exercises.length + 1 },
    ];
    setEditingWorkout({ ...editingWorkout, exercises: nextExercises });
    setShowLibraryPicker(false);
  };

  const handleSaveEditedWorkout = async () => {
    if (!editingWorkout || !editingWorkout.title.trim()) return;
    await onSaveWorkout({
      ...editingWorkout,
      title: editingWorkout.title.trim(),
      shortTitle: editingWorkout.shortTitle.trim() || editingWorkout.title.trim().slice(0, 28),
      code: editingWorkout.code.trim().toUpperCase().slice(0, 3) || 'X',
      updatedAt: new Date().toISOString(),
    });
    setEditingWorkout(null);
  };

  const handleRunImport = async () => {
    setImportFeedback(null);
    try {
      const result = await onImportJson(importText);
      setImportFeedback({
        type: 'ok',
        msg:
          result.kind === 'backup'
            ? `Backup restaurado: ${result.importedWorkouts} treino(s) e ${result.importedSessions} sessão(ões)!`
            : `${result.importedWorkouts} treino(s) importado(s) sem alterar seu histórico de cargas!`,
      });
      setImportText('');
    } catch (err) {
      setImportFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'JSON inválido. Confira o conteúdo colado.',
      });
    }
  };

  const handleFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImportText(reader.result);
        setImportFeedback(null);
      }
    };
    reader.readAsText(file);
  };

  // Fullscreen Workout Editor Mode
  if (editingWorkout) {
    return (
      <div className="space-y-4 pb-10">
        <header className="flex items-center justify-between gap-2 pt-1">
          <div>
            <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Editor de Treino
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Personalize exercícios, cargas-alvo, ordem e vídeos
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditingWorkout(null)}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            aria-label="Fechar editor"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {/* Workout Metadata */}
        <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-4 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-500">Código</label>
              <input
                type="text"
                maxLength={3}
                value={editingWorkout.code}
                onChange={(e) =>
                  setEditingWorkout({ ...editingWorkout, code: e.target.value.toUpperCase() })
                }
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-center text-sm font-extrabold uppercase dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="col-span-3">
              <label className="mb-1 block text-[11px] font-bold text-slate-500">
                Nome do treino
              </label>
              <input
                type="text"
                value={editingWorkout.title}
                onChange={(e) => setEditingWorkout({ ...editingWorkout, title: e.target.value })}
                placeholder="Ex.: DIA C — Core & Mobilidade"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-slate-500">
                Nome curto (barra superior)
              </label>
              <input
                type="text"
                value={editingWorkout.shortTitle}
                onChange={(e) =>
                  setEditingWorkout({ ...editingWorkout, shortTitle: e.target.value })
                }
                placeholder="Ex.: Core & Ombro"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-500">Minutos</label>
              <input
                type="number"
                value={editingWorkout.estimatedMinutes}
                onChange={(e) =>
                  setEditingWorkout({
                    ...editingWorkout,
                    estimatedMinutes: Math.max(10, Number(e.target.value) || 45),
                  })
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-center text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-500">
              Objetivo / Foco na piscina (opcional)
            </label>
            <input
              type="text"
              value={editingWorkout.poolFocus ?? ''}
              onChange={(e) => setEditingWorkout({ ...editingWorkout, poolFocus: e.target.value })}
              placeholder="Ex.: Resistência de ombro e estabilidade para nado peito/crawl"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-slate-500">Cor:</span>
              {THEME_PRESETS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setEditingWorkout({ ...editingWorkout, themeColor: color })}
                  style={{ backgroundColor: color }}
                  className={`h-7 w-7 rounded-full transition ${
                    editingWorkout.themeColor === color
                      ? 'scale-110 ring-2 ring-slate-900 ring-offset-2 dark:ring-white'
                      : 'opacity-70'
                  }`}
                  aria-label={`Cor ${color}`}
                />
              ))}
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={editingWorkout.activeInRotation}
                onChange={(e) =>
                  setEditingWorkout({ ...editingWorkout, activeInRotation: e.target.checked })
                }
                className="h-4 w-4 rounded accent-sky-600"
              />
              Sugerir na rotação automática
            </label>
          </div>
        </section>

        {/* Exercises List */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Exercícios ({editingWorkout.exercises.length})
            </h2>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setShowLibraryPicker(true)}
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Dumbbell className="h-3.5 w-3.5 text-sky-600" />
                Da biblioteca
              </button>
              <button
                type="button"
                onClick={() =>
                  openExerciseForm(createBlankExercise(editingWorkout.exercises.length + 1), null)
                }
                className="inline-flex h-9 items-center gap-1 rounded-xl bg-sky-600 px-3 text-xs font-bold text-white active:scale-95"
              >
                <Plus className="h-3.5 w-3.5" />
                Novo
              </button>
            </div>
          </div>

          {editingWorkout.exercises.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900">
              Adicione exercícios da biblioteca ou crie novos acima.
            </div>
          ) : (
            <div className="space-y-2">
              {editingWorkout.exercises.map((ex, idx) => (
                <div
                  key={`${ex.id}_${idx}`}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {idx + 1}. {ex.name}
                    </p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {ex.sets}×{ex.repsLabel} • {ex.restSeconds}s • {getLoadUnitLabel(ex.loadUnit)}
                      {ex.planB ? ` • Plano B: ${ex.planB.name}` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveExercise(idx, -1)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 disabled:opacity-30 dark:bg-slate-800 dark:text-slate-300"
                      aria-label="Subir"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === editingWorkout.exercises.length - 1}
                      onClick={() => handleMoveExercise(idx, 1)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 disabled:opacity-30 dark:bg-slate-800 dark:text-slate-300"
                      aria-label="Descer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openExerciseForm(ex, idx)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
                      aria-label="Editar exercício"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingWorkout({
                          ...editingWorkout,
                          exercises: editingWorkout.exercises
                            .filter((_, i) => i !== idx)
                            .map((item, i) => ({ ...item, order: i + 1 })),
                        })
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-300"
                      aria-label="Remover exercício"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Save bar */}
        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => setEditingWorkout(null)}
            className="h-12 rounded-2xl border border-slate-200 bg-white text-sm font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSaveEditedWorkout}
            className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-sm font-extrabold text-white shadow-md active:scale-95"
          >
            <Save className="h-4 w-4" />
            Salvar Treino
          </button>
        </div>

        {/* Library Picker Modal */}
        {showLibraryPicker && (
          <div className="fixed inset-0 z-50 flex items-end bg-slate-950/60 backdrop-blur-xs">
            <div className="safe-bottom max-h-[80vh] w-full overflow-hidden rounded-t-3xl bg-white dark:bg-slate-900">
              <div className="mx-auto max-w-lg">
                <div className="flex items-center justify-between border-b border-slate-200 p-4 dark:border-slate-800">
                  <h3 className="text-sm font-extrabold">Escolher da Biblioteca</h3>
                  <button
                    type="button"
                    onClick={() => setShowLibraryPicker(false)}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="max-h-[65vh] space-y-2 overflow-y-auto p-4">
                  {libraryPool.map((ex) => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => handleAddFromLibrary(ex)}
                      className="flex w-full items-center justify-between rounded-2xl border border-slate-200 p-3 text-left active:bg-sky-50 dark:border-slate-800"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold">{ex.name}</p>
                        <p className="truncate text-[11px] text-slate-500">
                          {ex.muscles} • {ex.sets}×{ex.repsLabel}
                        </p>
                      </div>
                      <Plus className="h-4 w-4 shrink-0 text-sky-600" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Exercise Form Modal */}
        {exerciseDraft && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 backdrop-blur-xs sm:items-center sm:p-4">
            <div className="safe-bottom max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-4 shadow-2xl sm:rounded-3xl dark:bg-slate-900">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-base font-extrabold">
                  {editingExerciseIdx === null ? 'Novo Exercício' : 'Editar Exercício'}
                </h3>
                <button
                  type="button"
                  onClick={() => setExerciseDraft(null)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="mb-1 block font-bold text-slate-600 dark:text-slate-300">
                    Nome do exercício *
                  </label>
                  <input
                    type="text"
                    value={exerciseDraft.name}
                    onChange={(e) => setExerciseDraft({ ...exerciseDraft, name: e.target.value })}
                    placeholder="Ex.: Remada Curvada com Halteres"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block font-bold text-slate-600 dark:text-slate-300">
                      Bloco
                    </label>
                    <input
                      type="text"
                      value={exerciseDraft.block}
                      onChange={(e) =>
                        setExerciseDraft({ ...exerciseDraft, block: e.target.value })
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-600 dark:text-slate-300">
                      Músculos alvo
                    </label>
                    <input
                      type="text"
                      value={exerciseDraft.muscles}
                      onChange={(e) =>
                        setExerciseDraft({ ...exerciseDraft, muscles: e.target.value })
                      }
                      placeholder="Ex.: Dorsais • Bíceps"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="mb-1 block font-bold text-slate-600 dark:text-slate-300">
                      Séries
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={exerciseDraft.sets}
                      onChange={(e) =>
                        setExerciseDraft({
                          ...exerciseDraft,
                          sets: Math.max(1, Number(e.target.value) || 3),
                        })
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2 text-center font-bold dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-600 dark:text-slate-300">
                      {exerciseDraft.timed ? 'Mín (s)' : 'Rep mín'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={exerciseDraft.repMin}
                      onChange={(e) =>
                        setExerciseDraft({
                          ...exerciseDraft,
                          repMin: Math.max(1, Number(e.target.value) || 10),
                        })
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2 text-center font-bold dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-600 dark:text-slate-300">
                      {exerciseDraft.timed ? 'Máx (s)' : 'Rep máx'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={exerciseDraft.repMax}
                      onChange={(e) =>
                        setExerciseDraft({
                          ...exerciseDraft,
                          repMax: Math.max(exerciseDraft.repMin, Number(e.target.value) || 12),
                        })
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2 text-center font-bold dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-600 dark:text-slate-300">
                      Desc. (s)
                    </label>
                    <input
                      type="number"
                      step={15}
                      min={15}
                      value={exerciseDraft.restSeconds}
                      onChange={(e) =>
                        setExerciseDraft({
                          ...exerciseDraft,
                          restSeconds: Math.max(15, Number(e.target.value) || 60),
                        })
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2 text-center font-bold dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block font-bold text-slate-600 dark:text-slate-300">
                      Unidade de carga
                    </label>
                    <select
                      value={exerciseDraft.loadUnit}
                      onChange={(e) =>
                        setExerciseDraft({
                          ...exerciseDraft,
                          loadUnit: e.target.value as LoadUnit,
                        })
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 font-semibold dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value="placas">Placas (máquina/polia)</option>
                      <option value="kg_per_dumbbell">kg (cada halter)</option>
                      <option value="kg_total">kg (total / barra / anilhas)</option>
                      <option value="bodyweight">Peso corporal</option>
                    </select>
                  </div>
                  <div className="flex flex-col justify-end gap-1.5 pb-1">
                    <label className="flex items-center gap-2 font-semibold">
                      <input
                        type="checkbox"
                        checked={exerciseDraft.unilateral}
                        onChange={(e) =>
                          setExerciseDraft({ ...exerciseDraft, unilateral: e.target.checked })
                        }
                        className="h-4 w-4 accent-sky-600"
                      />
                      Unilateral (Esq/Dir)
                    </label>
                    <label className="flex items-center gap-2 font-semibold">
                      <input
                        type="checkbox"
                        checked={exerciseDraft.timed}
                        onChange={(e) =>
                          setExerciseDraft({ ...exerciseDraft, timed: e.target.checked })
                        }
                        className="h-4 w-4 accent-sky-600"
                      />
                      Por tempo (cronômetro)
                    </label>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-600 dark:text-slate-300">
                    Link do YouTube (opcional — watch, shorts ou youtu.be)
                  </label>
                  <input
                    type="url"
                    value={youtubeInput}
                    onChange={(e) => setYoutubeInput(e.target.value)}
                    placeholder="https://youtube.com/watch?v=..."
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-600 dark:text-slate-300">
                    Aparelho na Pratique
                  </label>
                  <input
                    type="text"
                    value={exerciseDraft.equipmentPratique}
                    onChange={(e) =>
                      setExerciseDraft({ ...exerciseDraft, equipmentPratique: e.target.value })
                    }
                    placeholder="Ex.: Banco inclinado + halteres"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-600 dark:text-slate-300">
                    Dica de execução
                  </label>
                  <textarea
                    rows={2}
                    value={exerciseDraft.beginnerTip}
                    onChange={(e) =>
                      setExerciseDraft({ ...exerciseDraft, beginnerTip: e.target.value })
                    }
                    placeholder="Dica rápida para lembrar postura e respiração"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>

                {/* Optional Plan B */}
                <div className="rounded-2xl border border-purple-200 bg-purple-50/60 p-3 dark:border-purple-900/50 dark:bg-purple-950/20">
                  <label className="flex items-center gap-2 font-bold text-purple-900 dark:text-purple-200">
                    <input
                      type="checkbox"
                      checked={planBEnabled}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setPlanBEnabled(checked);
                        if (checked && !exerciseDraft.planB) {
                          setExerciseDraft({
                            ...exerciseDraft,
                            planB: {
                              name: '',
                              muscles: exerciseDraft.muscles,
                              loadUnit: exerciseDraft.loadUnit,
                              equipmentPratique: '',
                              howTo: '',
                              beginnerTip: '',
                              videoSearchQuery: '',
                            },
                          });
                        }
                      }}
                      className="h-4 w-4 accent-purple-600"
                    />
                    Cadastrar Plano B (substituto se ocupado)
                  </label>

                  {planBEnabled && exerciseDraft.planB && (
                    <div className="mt-2.5 space-y-2">
                      <input
                        type="text"
                        value={exerciseDraft.planB.name}
                        onChange={(e) =>
                          setExerciseDraft({
                            ...exerciseDraft,
                            planB: { ...exerciseDraft.planB!, name: e.target.value },
                          })
                        }
                        placeholder="Nome do substituto"
                        className="h-9 w-full rounded-xl border border-purple-200 bg-white px-3 dark:border-purple-800 dark:bg-slate-900"
                      />
                      <input
                        type="text"
                        value={exerciseDraft.planB.equipmentPratique}
                        onChange={(e) =>
                          setExerciseDraft({
                            ...exerciseDraft,
                            planB: { ...exerciseDraft.planB!, equipmentPratique: e.target.value },
                          })
                        }
                        placeholder="Qual aparelho/acessório usa"
                        className="h-9 w-full rounded-xl border border-purple-200 bg-white px-3 dark:border-purple-800 dark:bg-slate-900"
                      />
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleCommitExerciseDraft}
                  disabled={!exerciseDraft.name.trim()}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-sky-600 text-sm font-extrabold text-white disabled:opacity-40"
                >
                  <Check className="h-4 w-4" />
                  Confirmar Exercício
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Main Workouts List
  return (
    <div className="space-y-4 pb-6">
      <header className="flex items-center justify-between gap-2 pt-1">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">Meus Treinos</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Crie, edite ou importe novas fichas em JSON
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditingWorkout(createBlankWorkout(workouts.length))}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 text-xs font-extrabold text-white shadow-sm active:scale-95"
        >
          <Plus className="h-4 w-4" />
          Novo Treino
        </button>
      </header>

      {/* Workout Cards */}
      <div className="space-y-3">
        {workouts.map((w) => {
          const posterUrl = resolveAssetUrl(w.infographicImage);
          return (
            <article
              key={w.id}
              className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="h-1.5 w-full" style={{ backgroundColor: w.themeColor }} />
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3">
                    <span
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-base font-black text-white shadow-xs"
                      style={{ backgroundColor: w.themeColor }}
                    >
                      {w.code}
                    </span>
                    <div>
                      <h2 className="text-base leading-snug font-extrabold text-slate-900 dark:text-white">
                        {w.title}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {w.exercises.length} exercícios • ~{w.estimatedMinutes} min
                        {w.activeInRotation ? ' • Na rotação' : ' • Avulso'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Exercise preview chips */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {w.exercises.slice(0, 5).map((ex) => (
                    <span
                      key={ex.id}
                      className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      {ex.name}
                    </span>
                  ))}
                  {w.exercises.length > 5 && (
                    <span className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-500 dark:bg-slate-800">
                      +{w.exercises.length - 5}
                    </span>
                  )}
                </div>

                {/* Action buttons */}
                <div className="mt-3.5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onStartWorkout(w)}
                    style={{ backgroundColor: w.themeColor }}
                    className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-extrabold text-white active:scale-95"
                  >
                    <Play className="h-3.5 w-3.5 fill-white" />
                    Iniciar
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingWorkout({
                        ...w,
                        exercises: w.exercises.map((e) => ({ ...e })),
                      })
                    }
                    className="inline-flex h-10 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDuplicate(w)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    aria-label="Duplicar treino"
                    title="Duplicar treino"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                  {posterUrl && (
                    <button
                      type="button"
                      onClick={() => onOpenZoom(posterUrl, w.title, 'Infográfico completo')}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-sky-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-300"
                      aria-label="Abrir infográfico"
                      title="Abrir infográfico"
                    >
                      <ImageIcon className="h-4 w-4" />
                    </button>
                  )}
                  {!w.isDefault && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Excluir o treino "${w.title}"? O histórico já registrado será mantido.`)) {
                          onDeleteWorkout(w.id);
                        }
                      }}
                      className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600 active:scale-95 dark:bg-red-950/40 dark:text-red-300"
                      aria-label="Excluir treino"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* JSON Import / Backup Bridge */}
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300">
            <FileJson className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Importar Treino JSON & Backup
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Quer montar uma ficha nova (ex.: Fase 2) pelo chat e jogar aqui em 1 toque? Importe o
              JSON preservando 100% do seu histórico de cargas.
            </p>
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setShowImportModal(true);
              setImportFeedback(null);
            }}
            className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-sky-600 text-xs font-bold text-white active:scale-95"
          >
            <Upload className="h-4 w-4" />
            Importar JSON
          </button>
          <button
            type="button"
            onClick={onExportBackup}
            className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-4 w-4" />
            Backup Completo
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            if (
              window.confirm(
                'Restaurar Dia A e Dia B originais? Seus treinos extras e todo o histórico de cargas continuam intactos.'
              )
            ) {
              onRestoreDefaults();
            }
          }}
          className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 underline dark:text-slate-400"
        >
          <RotateCcw className="h-3 w-3" />
          Restaurar Dia A e Dia B padrão
        </button>
      </section>

      {/* Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 backdrop-blur-xs sm:items-center sm:p-4">
          <div className="safe-bottom w-full max-w-lg rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">Importar Treino ou Backup JSON</h3>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Escolha um arquivo <code>.json</code> ou cole o JSON de um novo treino abaixo:
            </p>

            <label className="mt-3 flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-sky-400 bg-sky-50/70 text-xs font-bold text-sky-700 dark:border-sky-700 dark:bg-sky-950/30 dark:text-sky-300">
              <Upload className="h-4 w-4" />
              Selecionar arquivo .json do celular
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileUpload(file);
                }}
              />
            </label>

            <textarea
              rows={6}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder='Cole o JSON aqui (ex.: { "code": "C", "title": "...", "exercises": [...] })'
              className="mt-3 w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800"
            />

            {importFeedback && (
              <p
                className={`mt-2 rounded-xl p-2.5 text-xs font-semibold ${
                  importFeedback.type === 'ok'
                    ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                    : 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-200'
                }`}
              >
                {importFeedback.msg}
              </p>
            )}

            <button
              type="button"
              onClick={handleRunImport}
              disabled={!importText.trim()}
              className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-sky-600 text-sm font-extrabold text-white disabled:opacity-40"
            >
              <Check className="h-4 w-4" />
              Importar agora
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
