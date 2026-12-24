import { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  ExternalLink,
  HelpCircle,
  Lightbulb,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Waves,
  Wrench,
} from 'lucide-react';
import { GOLDEN_RULES } from '../data/defaultPlan';
import type { ExerciseDefinition, UserSettings, WorkoutSession, WorkoutTemplate } from '../types';
import {
  formatWeightDisplay,
  getExerciseSummary,
  getHistoryKey,
  getLoadUnitLabel,
} from '../utils/workoutLogic';
import { getYouTubeSearchUrl } from '../utils/youtube';
import { YouTubeSection } from '../components/YouTubeSection';

interface GuideViewProps {
  workouts: WorkoutTemplate[];
  completedSessions: WorkoutSession[];
  settings: UserSettings;
  onSaveVideoOverride: (key: string, videoId: string) => void;
  onOpenZoom: (src: string, title: string, subtitle?: string) => void;
}

type CategoryFilter = 'all' | 'dia_a' | 'dia_b' | 'ombros' | 'superiores' | 'inferiores' | 'core';

interface IndexedExercise {
  workoutCode: string;
  workoutId: string;
  workoutColor: string;
  exercise: ExerciseDefinition;
}

export function GuideView({
  workouts,
  completedSessions,
  settings,
  onSaveVideoOverride,
  onOpenZoom,
}: GuideViewProps) {
  const [subTab, setSubTab] = useState<'library' | 'faq'>('library');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  const allExercises = useMemo<IndexedExercise[]>(() => {
    const list: IndexedExercise[] = [];
    for (const w of workouts) {
      for (const ex of [...w.exercises].sort((a, b) => a.order - b.order)) {
        list.push({
          workoutCode: w.code,
          workoutId: w.id,
          workoutColor: w.themeColor,
          exercise: ex,
        });
      }
    }
    return list;
  }, [workouts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allExercises.filter(({ workoutId, exercise }) => {
      if (filter === 'dia_a' && workoutId !== 'dia_a') return false;
      if (filter === 'dia_b' && workoutId !== 'dia_b') return false;
      const meta = `${exercise.block} ${exercise.muscles} ${exercise.name}`.toLowerCase();
      if (filter === 'ombros' && !/aquecimento|ombro|manguito|escápula|face pull/.test(meta))
        return false;
      if (
        filter === 'superiores' &&
        !/dorsa|peito|tríceps|costas|remada|puxada|pulldown|supino/.test(meta)
      )
        return false;
      if (filter === 'inferiores' && !/quadríceps|glúteo|isquiotibiais|coxa|perna|leg|afundo|flexora|pélvica/.test(meta))
        return false;
      if (filter === 'core' && !/core|abdômen|prancha|pallof|dead bug/.test(meta)) return false;

      if (!q) return true;
      return (
        exercise.name.toLowerCase().includes(q) ||
        exercise.muscles.toLowerCase().includes(q) ||
        exercise.equipmentPratique.toLowerCase().includes(q) ||
        (exercise.planB?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [allExercises, filter, search]);

  return (
    <div className="space-y-4 pb-6">
      <header className="pt-1">
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
          Guia & Dúvidas
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Estude aparelhos, vídeos, Planos B e regras de treino para natação
        </p>
      </header>

      {/* Sub-tabs */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-200/70 p-1 dark:bg-slate-800">
        <button
          type="button"
          onClick={() => setSubTab('library')}
          className={`flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
            subTab === 'library'
              ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-700 dark:text-sky-300'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          Exercícios ({allExercises.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('faq')}
          className={`flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
            subTab === 'faq'
              ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-700 dark:text-sky-300'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <HelpCircle className="h-4 w-4" />
          Dúvidas Rápidas
        </button>
      </div>

      {subTab === 'library' ? (
        <>
          {/* Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar exercício, polia, halter ou Plano B..."
              className="h-11 w-full rounded-2xl border border-slate-200 bg-white pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
          </div>

          {/* Filter Chips */}
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'dia_a', label: 'Dia A' },
                { id: 'dia_b', label: 'Dia B' },
                { id: 'ombros', label: 'Ombros' },
                { id: 'superiores', label: 'Superiores' },
                { id: 'inferiores', label: 'Pernas' },
                { id: 'core', label: 'Core' },
              ] as const
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilter(chip.id)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  filter === chip.id
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Exercise Cards */}
          <div className="space-y-2.5">
            {filtered.map(({ workoutCode, workoutId, workoutColor, exercise }) => {
              const cardKey = `${workoutId}::${exercise.id}`;
              const expanded = expandedKey === cardKey;
              const summary = getExerciseSummary(completedSessions, exercise, false);
              const overrideKey = getHistoryKey(exercise.id, false);
              const videoId = settings.videoOverrides[overrideKey] ?? exercise.youtubeVideoId;

              return (
                <article
                  key={cardKey}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedKey(expanded ? null : cardKey)}
                    className="flex w-full items-center justify-between gap-3 p-3.5 text-left"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-black text-white"
                        style={{ backgroundColor: workoutColor }}
                      >
                        {workoutCode}
                        {exercise.order}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                            {exercise.name}
                          </h3>
                          {exercise.isUpgrade && (
                            <span className="shrink-0 text-xs" title="Exercício Upgrade">
                              ⭐
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {exercise.sets}×{exercise.repsLabel} • {exercise.restSeconds}s
                          {summary.lastPoint?.topWeight
                            ? ` • Última: ${formatWeightDisplay(
                                summary.lastPoint.topWeight,
                                summary.lastPoint.loadUnit
                              )}`
                            : ''}
                        </p>
                      </div>
                    </div>
                    {expanded ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                  </button>

                  {expanded && (
                    <div className="space-y-3 border-t border-slate-100 p-3.5 pt-3 dark:border-slate-800">
                      <YouTubeSection
                        title={exercise.name}
                        image={exercise.image}
                        videoId={videoId}
                        searchQuery={exercise.videoSearchQuery}
                        onSaveVideoOverride={(id) => onSaveVideoOverride(overrideKey, id)}
                        onOpenZoom={onOpenZoom}
                      />

                      <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                        <span className="rounded-lg bg-slate-100 px-2 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {exercise.muscles}
                        </span>
                        <span className="rounded-lg bg-sky-50 px-2 py-1 text-sky-700 dark:bg-sky-950 dark:text-sky-300">
                          Carga: {getLoadUnitLabel(exercise.loadUnit)}
                        </span>
                      </div>

                      <div className="space-y-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                        <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                          <p className="mb-1 flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                            <Wrench className="h-3.5 w-3.5 text-slate-500" />
                            Na Pratique (Aparelho)
                          </p>
                          <p>{exercise.equipmentPratique}</p>
                        </div>

                        <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                          <p className="mb-1 flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                            <Dumbbell className="h-3.5 w-3.5 text-sky-600" />
                            Passo a passo
                          </p>
                          <p>{exercise.howTo}</p>
                        </div>

                        <div className="rounded-xl bg-amber-50 p-3 text-amber-950 dark:bg-amber-950/40 dark:text-amber-200">
                          <p className="mb-1 flex items-center gap-1.5 font-bold">
                            <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
                            Dica de novato
                          </p>
                          <p>{exercise.beginnerTip}</p>
                        </div>

                        {exercise.poolTransfer && (
                          <div className="rounded-xl bg-sky-50 p-3 text-sky-950 dark:bg-sky-950/40 dark:text-sky-200">
                            <p className="mb-1 flex items-center gap-1.5 font-bold">
                              <Waves className="h-3.5 w-3.5 text-sky-600" />
                              Na piscina
                            </p>
                            <p>{exercise.poolTransfer}</p>
                          </div>
                        )}

                        {exercise.planB && (
                          <div className="rounded-xl border border-purple-200 bg-purple-50/70 p-3 text-purple-950 dark:border-purple-900/50 dark:bg-purple-950/30 dark:text-purple-200">
                            <p className="mb-1 flex items-center gap-1.5 font-bold">
                              <RefreshCw className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400" />
                              Plano B (se o aparelho estiver ocupado)
                            </p>
                            <p className="font-bold">{exercise.planB.name}</p>
                            <p className="mt-1">{exercise.planB.equipmentPratique}</p>
                            <p className="mt-1 opacity-90">{exercise.planB.howTo}</p>
                            <a
                              href={getYouTubeSearchUrl(exercise.planB.videoSearchQuery)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-2 inline-flex items-center gap-1 font-bold text-purple-700 underline dark:text-purple-300"
                            >
                              Ver vídeo do Plano B no YouTube
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}

            {filtered.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700">
                Nenhum exercício encontrado para essa busca.
              </div>
            )}
          </div>
        </>
      ) : (
        /* Quick FAQ / Gym Survival Guide */
        <div className="space-y-3">
          {/* 3 Golden Rules */}
          <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
              <Sparkles className="h-4 w-4 text-amber-500" />
              As 3 Regras de Ouro na Pratique
            </h2>
            <div className="space-y-2.5">
              {GOLDEN_RULES.map((rule, idx) => (
                <div
                  key={rule.id}
                  className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/70"
                >
                  <p className="text-xs font-extrabold text-sky-700 dark:text-sky-300">
                    {idx + 1}. {rule.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {rule.summary}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Cable Tower Guide */}
          <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
              <Wrench className="h-4 w-4 text-sky-600" />
              Manual Rápido da Torre de Polia (Crossover)
            </h2>
            <ul className="space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <li>
                <strong className="text-slate-900 dark:text-white">Ajustar a altura:</strong> puxe
                o pino colorido/prateado da coluna, deslize o carrinho até a altura desejada
                (cotovelo, peito, rosto ou topo) e solte até ouvir o <em>“clique”</em> de trava.
              </li>
              <li>
                <strong className="text-slate-900 dark:text-white">Trocar o acessório:</strong>{' '}
                aperte o mosquetão na ponta do cabo para trocar entre <strong>corda dupla</strong>{' '}
                (Tríceps, Face Pull), <strong>puxador simples</strong> (Rotação Externa, Pallof),{' '}
                <strong>barra reta curta</strong> (Pulldown) e <strong>triângulo</strong> (Remada).
              </li>
              <li>
                <strong className="text-slate-900 dark:text-white">Ajustar as placas:</strong>{' '}
                coloque o pino na pilha de pesos contando de cima para baixo (1ª placa = mais leve).
                Polias diferentes podem parecer mais leves ou pesadas — use a{' '}
                <strong>Nota do exercício</strong> para lembrar qual torre você usou!
              </li>
            </ul>
          </section>

          {/* Load units guide */}
          <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
              <Dumbbell className="h-4 w-4 text-teal-600" />
              Como anotar cargas sem se confundir
            </h2>
            <ul className="space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <li>
                <strong>Placas:</strong> anote o número da placa (ex.: 4 placas) — é mais confiável
                que kg impresso porque polias variam de roldana.
              </li>
              <li>
                <strong>kg (cada halter):</strong> no Supino com Halteres e Afundo, anote o peso de{' '}
                <strong>um único halter</strong> (ex.: 8 kg).
              </li>
              <li>
                <strong>kg (total):</strong> no Leg Press 45°, anote a soma das anilhas que você
                colocou (ex.: 20 kg de cada lado = 40 kg).
              </li>
              <li>
                <strong>Peso corporal:</strong> Prancha registra segundos; na Elevação Pélvica você
                pode tocar em <em>“+ Carga extra”</em> quando evoluir para halter no quadril.
              </li>
            </ul>
          </section>

          {/* Shoulder Safety */}
          <section className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/30">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-extrabold text-emerald-900 dark:text-emerald-200">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Segurança dos Ombros para Nadadores
            </h2>
            <p className="text-xs leading-relaxed text-emerald-900/90 dark:text-emerald-200/90">
              Queimação muscular uniforme durante a série é normal. Já <strong>pontada aguda</strong>{' '}
              na frente ou no topo do ombro, estalo doloroso ou dor que piora após o treino é sinal
              de parada: reduza o peso, diminua a amplitude e marque{' '}
              <strong>⚠️ Incômodo</strong> no check-in pós-treino para o app segurar a progressão
              até estabilizar.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
