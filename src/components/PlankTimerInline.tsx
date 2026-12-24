import { useEffect, useRef, useState } from 'react';
import { Check, Pause, Play, RotateCcw } from 'lucide-react';
import { playGentleChime, triggerVibration } from '../utils/androidApis';

interface PlankTimerInlineProps {
  targetMin: number;
  targetMax: number;
  vibrationEnabled: boolean;
  soundEnabled: boolean;
  onComplete: (seconds: number) => void;
}

export function PlankTimerInline({
  targetMin,
  targetMax,
  vibrationEnabled,
  soundEnabled,
  onComplete,
}: PlankTimerInlineProps) {
  const [running, setRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const startedAtRef = useRef<number | null>(null);
  const baseElapsedRef = useRef(0);
  const minHitRef = useRef(false);
  const maxHitRef = useRef(false);

  useEffect(() => {
    if (!running) return;
    startedAtRef.current = Date.now();

    const interval = window.setInterval(() => {
      if (startedAtRef.current === null) return;
      const nextMs = baseElapsedRef.current + (Date.now() - startedAtRef.current);
      setElapsedMs(nextMs);

      const sec = Math.floor(nextMs / 1000);
      if (sec >= targetMin && !minHitRef.current) {
        minHitRef.current = true;
        triggerVibration(80, vibrationEnabled);
        playGentleChime(soundEnabled, 'milestone');
      }
      if (sec >= targetMax && !maxHitRef.current) {
        maxHitRef.current = true;
        triggerVibration([120, 60, 120], vibrationEnabled);
        playGentleChime(soundEnabled, 'timer_done');
      }
    }, 100);

    return () => window.clearInterval(interval);
  }, [running, targetMin, targetMax, vibrationEnabled, soundEnabled]);

  const seconds = Math.floor(elapsedMs / 1000);
  const progressPct = Math.min(100, (seconds / Math.max(1, targetMax)) * 100);

  const toggle = () => {
    if (running) {
      if (startedAtRef.current !== null) {
        baseElapsedRef.current += Date.now() - startedAtRef.current;
        setElapsedMs(baseElapsedRef.current);
      }
      startedAtRef.current = null;
      setRunning(false);
    } else {
      setRunning(true);
    }
  };

  const reset = () => {
    setRunning(false);
    startedAtRef.current = null;
    baseElapsedRef.current = 0;
    minHitRef.current = false;
    maxHitRef.current = false;
    setElapsedMs(0);
  };

  const finishAndSave = () => {
    const finalSecs = Math.max(1, seconds);
    reset();
    onComplete(finalSecs);
  };

  const zoneColor =
    seconds >= targetMax
      ? 'bg-emerald-500'
      : seconds >= targetMin
        ? 'bg-teal-500'
        : 'bg-sky-500';

  const statusText =
    seconds >= targetMax
      ? `Meta máxima (${targetMax}s) batida!`
      : seconds >= targetMin
        ? `Meta mínima (${targetMin}s) atingida — continue firme até ${targetMax}s`
        : `Meta: ${targetMin}s–${targetMax}s • Contraia abdômen e glúteos`;

  return (
    <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-3.5 dark:border-sky-900/60 dark:bg-sky-950/30">
      <div className="flex items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-semibold tracking-wide text-sky-700 uppercase dark:text-sky-300">
            Cronômetro Isométrico
          </span>
          <div className="tabular-nums text-3xl font-extrabold text-slate-900 dark:text-white">
            {seconds}s
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggle}
            className={`flex h-12 items-center gap-1.5 rounded-xl px-4 text-sm font-bold text-white shadow-sm active:scale-95 ${
              running ? 'bg-amber-600' : 'bg-sky-600'
            }`}
          >
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-white" />}
            {running ? 'Pausar' : seconds > 0 ? 'Continuar' : 'Iniciar'}
          </button>

          {seconds > 0 && (
            <>
              <button
                type="button"
                onClick={finishAndSave}
                className="flex h-12 items-center gap-1 rounded-xl bg-emerald-600 px-3.5 text-sm font-bold text-white shadow-sm active:scale-95"
              >
                <Check className="h-4 w-4" />
                Salvar
              </button>
              <button
                type="button"
                onClick={reset}
                className="flex h-12 w-10 items-center justify-center rounded-xl bg-white text-slate-600 shadow-xs dark:bg-slate-800 dark:text-slate-300"
                aria-label="Zerar cronômetro"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div
          className={`h-full rounded-full transition-all duration-150 ${zoneColor}`}
          style={{ width: `${progressPct}%` }}
        />
      </div>
      <p className="mt-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">{statusText}</p>
    </div>
  );
}
