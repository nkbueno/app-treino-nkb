import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, FastForward, Minus, Plus, Timer, Volume2, VolumeX, X } from 'lucide-react';
import type { RestTimerState } from '../types';
import { playGentleChime, triggerVibration } from '../utils/androidApis';
import { formatClock } from '../utils/workoutLogic';

interface RestTimerBarProps {
  timer: RestTimerState | null;
  swimTomorrow: boolean;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  onToggleSound: () => void;
  onAdjust: (deltaSeconds: number) => void;
  onDismiss: () => void;
}

export function RestTimerBar({
  timer,
  swimTomorrow,
  soundEnabled,
  vibrationEnabled,
  onToggleSound,
  onAdjust,
  onDismiss,
}: RestTimerBarProps) {
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [finishedBanner, setFinishedBanner] = useState(false);
  const notifiedEndsAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (!timer) {
      setRemainingSeconds(0);
      return;
    }

    setFinishedBanner(false);

    const tick = () => {
      const diffMs = timer.endsAt - Date.now();
      const secs = Math.max(0, Math.ceil(diffMs / 1000));
      setRemainingSeconds(secs);

      if (diffMs <= 0 && notifiedEndsAtRef.current !== timer.endsAt) {
        notifiedEndsAtRef.current = timer.endsAt;
        triggerVibration([150, 80, 150], vibrationEnabled);
        playGentleChime(soundEnabled, 'timer_done');
        setFinishedBanner(true);
      }
    };

    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [timer, soundEnabled, vibrationEnabled]);

  if (!timer && !finishedBanner) return null;

  if (finishedBanner || (timer && remainingSeconds <= 0)) {
    return (
      <div className="safe-bottom fixed inset-x-0 bottom-0 z-40 px-3 pb-3">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3 rounded-2xl bg-emerald-600 px-4 py-3.5 text-white shadow-xl shadow-emerald-950/30">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-6 w-6 shrink-0" />
            <div>
              <p className="text-sm font-bold">Descanso concluído!</p>
              <p className="text-xs text-emerald-100">
                {swimTomorrow
                  ? 'RIR 1–2 ativo: pare 1–2 reps antes da falha'
                  : 'Ritmo: 1s firme • 2–3s voltando devagar'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setFinishedBanner(false);
              onDismiss();
            }}
            className="flex h-10 shrink-0 items-center gap-1 rounded-xl bg-white/20 px-3 text-xs font-bold active:scale-95"
          >
            Ok
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  const total = Math.max(1, timer?.totalSeconds ?? 60);
  const pct = Math.min(100, Math.max(0, ((total - remainingSeconds) / total) * 100));

  return (
    <div className="safe-bottom fixed inset-x-0 bottom-0 z-40 px-3 pb-3">
      <div className="mx-auto max-w-lg overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-white shadow-2xl">
        {/* Progress bar */}
        <div className="h-1.5 w-full bg-slate-800">
          <div
            className="h-full bg-sky-400 transition-all duration-200"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="flex items-center justify-between gap-2 px-3.5 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/20 text-sky-400">
              <Timer className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <span className="tabular-nums text-2xl font-extrabold tracking-tight">
                  {formatClock(remainingSeconds)}
                </span>
                <span className="text-[11px] font-medium text-slate-400">descanso</span>
              </div>
              <p className="text-[11px] text-slate-300">
                {swimTomorrow
                  ? '🏊 Véspera de piscina: pare 1–2 reps antes da falha'
                  : 'Ritmo: 1s firme • 2–3s voltando devagar'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-slate-300 active:scale-95"
            aria-label={soundEnabled ? 'Silenciar alerta sonoro' : 'Ativar alerta sonoro'}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 border-t border-slate-800 bg-slate-950/60 px-3 py-2">
          <button
            type="button"
            onClick={() => onAdjust(-15)}
            className="flex h-10 items-center justify-center gap-1 rounded-xl bg-slate-800 text-xs font-bold text-slate-200 active:scale-95"
          >
            <Minus className="h-3.5 w-3.5" />
            15s
          </button>
          <button
            type="button"
            onClick={() => onAdjust(15)}
            className="flex h-10 items-center justify-center gap-1 rounded-xl bg-slate-800 text-xs font-bold text-slate-200 active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" />
            15s
          </button>
          <button
            type="button"
            onClick={() => {
              setFinishedBanner(false);
              onDismiss();
            }}
            className="flex h-10 items-center justify-center gap-1 rounded-xl bg-sky-600 text-xs font-bold text-white active:scale-95"
          >
            Pular
            <FastForward className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
