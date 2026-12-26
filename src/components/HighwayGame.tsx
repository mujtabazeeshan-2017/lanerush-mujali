import { useEffect, useRef, useState, type TouchEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { HighwayGameEngine } from '../game/engine';
import {
  DIFFICULTY_CONFIGS,
  DifficultyMode,
  HudSnapshot,
  ROAD_CONSTANTS,
  TimeOfDay,
} from '../game/types';

function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'TITLE',
  score: 0,
  bestScore: 0,
  speedKmh: 115,
  distanceKm: 0,
  coins: 0,
  boostersCollected: 0,
  nearMisses: 0,
  combo: 0,
  boostCharge: 65,
  boosting: false,
  scoreMultiplier: 1,
  timeRemainingSec: ROAD_CONSTANTS.SURVIVAL_DURATION_SEC,
  survivalDurationSec: ROAD_CONSTANTS.SURVIVAL_DURATION_SEC,
  survivedSec: 0,
  difficulty: 'highway',
  timeOfDay: 'sunset',
  muted: false,
  isNewBest: false,
  crashReason: '',
};

const DIFFICULTIES: DifficultyMode[] = ['cruise', 'highway', 'rush'];
const TIMES_OF_DAY: Array<{ id: TimeOfDay; label: string }> = [
  { id: 'sunset', label: 'Sunset' },
  { id: 'day', label: 'Day' },
  { id: 'night', label: 'Night' },
];

export default function HighwayGame() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<HighwayGameEngine | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const engine = new HighwayGameEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        engine.resize(rect.width, rect.height);
      }
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);
    engine.startLoop();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      const key = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(key)) {
        e.preventDefault();
      }
      if (key === 'arrowleft' || key === 'a') {
        if (!e.repeat) engine.shiftLane(-1);
      } else if (key === 'arrowright' || key === 'd') {
        if (!e.repeat) engine.shiftLane(1);
      } else if (key === 'arrowdown' || key === 's') {
        engine.setBrake(true);
      } else if (key === 'arrowup' || key === 'w' || key === 'shift') {
        engine.setBoost(true);
      } else if (key === 'p' || key === 'escape') {
        if (!e.repeat) engine.togglePause();
      } else if (key === 'm') {
        if (!e.repeat) engine.toggleMute();
      } else if (key === ' ' || key === 'enter') {
        if (!e.repeat) {
          const phase = engine.getPhase();
          if (phase === 'TITLE' || phase === 'GAME_OVER' || phase === 'VICTORY') {
            engine.startGame();
          } else if (phase === 'PAUSED') {
            engine.togglePause();
          }
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'arrowdown' || key === 's') {
        engine.setBrake(false);
      } else if (key === 'arrowup' || key === 'w' || key === 'shift') {
        engine.setBoost(false);
      }
    };

    const handleBlur = () => {
      engine.setBrake(false);
      engine.setBoost(false);
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      ro.disconnect();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      engine.stopLoop();
      engineRef.current = null;
    };
  }, []);

  const handleTouchStart = (e: TouchEvent<HTMLCanvasElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: TouchEvent<HTMLCanvasElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || !engineRef.current || hud.phase !== 'PLAYING') return;
    const end = e.changedTouches[0];
    if (!end) return;
    const dx = end.clientX - start.x;
    const dy = end.clientY - start.y;

    if (Math.abs(dx) > 26 && Math.abs(dx) > Math.abs(dy)) {
      engineRef.current.shiftLane(dx > 0 ? 1 : -1);
    } else if (Math.abs(dx) < 12 && Math.abs(dy) < 12) {
      // Tap left/right half of road for intuitive mobile steering
      const rect = e.currentTarget.getBoundingClientRect();
      const relX = (end.clientX - rect.left) / rect.width;
      engineRef.current.shiftLane(relX < 0.5 ? -1 : 1);
    }
  };

  const isPlayingOrPaused = hud.phase === 'PLAYING' || hud.phase === 'PAUSED';

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[calc(100vh-61px)] min-h-[540px] max-h-[960px] overflow-hidden bg-slate-950 select-none"
    >
      {/* Full-bleed perspective highway canvas */}
      <canvas
        ref={canvasRef}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="block w-full h-full touch-none"
      />

      {/* Top unobtrusive game HUD — active play & paused */}
      {isPlayingOrPaused && (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between px-4 sm:px-6 pt-4">
          {/* Score & 2-minute survival countdown readout */}
          <div className="flex items-center gap-4 sm:gap-5 bg-slate-950/65 backdrop-blur-md border border-white/10 rounded-xl px-4 py-2.5">
            <div>
              <div className="text-[11px] font-medium text-slate-300/80">Score</div>
              <div className="flex items-baseline gap-2">
                <div className="font-mono text-2xl font-bold leading-tight text-white tabular-nums">
                  {hud.score.toLocaleString()}
                </div>
                <span
                  className={`font-mono text-xs font-bold tabular-nums ${
                    hud.boosting ? 'text-sky-300' : 'text-amber-300/90'
                  }`}
                >
                  {hud.scoreMultiplier.toFixed(1)}×
                </span>
              </div>
            </div>
            <div className="h-8 w-px bg-white/15" />
            <div>
              <div className="flex items-center gap-1 text-[11px] font-medium text-slate-300/80">
                <Clock className="h-3 w-3" />
                <span>Survive</span>
              </div>
              <div
                className={`font-mono text-xl font-bold leading-tight tabular-nums ${
                  hud.timeRemainingSec <= 15 ? 'text-amber-300' : 'text-emerald-300'
                }`}
              >
                {formatClock(hud.timeRemainingSec)}
              </div>
            </div>
            <div className="hidden sm:block h-8 w-px bg-white/15" />
            <div className="hidden sm:block">
              <div className="text-[11px] font-medium text-slate-300/80">Best</div>
              <div className="font-mono text-base font-semibold leading-tight text-amber-300 tabular-nums">
                {hud.bestScore.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Right compact speedometer + utility actions */}
          <div className="pointer-events-auto flex items-center gap-2">
            <div className="hidden sm:flex items-baseline gap-1.5 bg-slate-950/65 backdrop-blur-md border border-white/10 rounded-xl px-4 py-2">
              <span
                className={`font-mono text-2xl font-bold tabular-nums leading-none ${
                  hud.boosting ? 'text-sky-300' : 'text-white'
                }`}
              >
                {hud.speedKmh}
              </span>
              <span className="text-xs font-medium text-slate-300/80">km/h</span>
            </div>

            <button
              type="button"
              onClick={() => engineRef.current?.toggleMute()}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950/65 hover:bg-slate-900/90 border border-white/10 text-slate-200 transition-colors cursor-pointer"
            >
              {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.togglePause()}
              aria-label={hud.phase === 'PAUSED' ? 'Resume game' : 'Pause game'}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950/65 hover:bg-slate-900/90 border border-white/10 text-slate-200 transition-colors cursor-pointer"
            >
              {hud.phase === 'PAUSED' ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </button>
          </div>
        </div>
      )}

      {/* Subtle Nitro Boost charge & multiplier meter during play */}
      {isPlayingOrPaused && (
        <div className="pointer-events-none absolute left-4 sm:left-6 bottom-4 sm:bottom-6 flex items-center gap-3 bg-slate-950/65 backdrop-blur-md border border-white/10 rounded-xl px-3.5 py-2">
          <Zap className={`h-4 w-4 ${hud.boosting ? 'text-sky-300' : 'text-amber-400'}`} />
          <div className="w-28 sm:w-36">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-300 mb-1">
              <span>{hud.boosting ? `Boost · ${hud.scoreMultiplier.toFixed(1)}× pts` : 'Boost'}</span>
              <span className="font-mono tabular-nums">{hud.boostCharge}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className={`h-full transition-[width] duration-75 ${
                  hud.boosting ? 'bg-sky-400' : 'bg-amber-400'
                }`}
                style={{ width: `${hud.boostCharge}%` }}
              />
            </div>
          </div>
          <div className="pl-2.5 border-l border-white/15 text-[11px] text-slate-300 whitespace-nowrap font-mono tabular-nums">
            {hud.boostersCollected} pickups
          </div>
          {hud.combo >= 2 && (
            <div className="pl-2 border-l border-white/15 font-mono text-xs font-semibold text-amber-300 tabular-nums whitespace-nowrap">
              {hud.combo}x chain
            </div>
          )}
        </div>
      )}

      {/* Bottom-right lighting switch & touch-friendly steering buttons during play */}
      {hud.phase === 'PLAYING' && (
        <div className="absolute right-4 sm:right-6 bottom-4 sm:bottom-6 flex items-center gap-2">
          <button
            type="button"
            onPointerDown={() => engineRef.current?.shiftLane(-1)}
            aria-label="Steer left"
            className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-950/65 hover:bg-slate-900 active:scale-95 border border-white/15 text-white transition cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onPointerDown={() => engineRef.current?.setBoost(true)}
            onPointerUp={() => engineRef.current?.setBoost(false)}
            onPointerLeave={() => engineRef.current?.setBoost(false)}
            aria-label="Hold for boost"
            className={`flex h-12 px-3.5 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
              hud.boosting
                ? 'bg-sky-500/85 border-sky-300 text-slate-950'
                : 'bg-slate-950/65 hover:bg-slate-900 border-white/15 text-amber-300'
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            <span>Boost</span>
          </button>
          <button
            type="button"
            onPointerDown={() => engineRef.current?.shiftLane(1)}
            aria-label="Steer right"
            className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-950/65 hover:bg-slate-900 active:scale-95 border border-white/15 text-white transition cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Title Overlay — floats cleanly over the live forward-facing demo highway */}
      {hud.phase === 'TITLE' && (
        <div className="absolute inset-0 flex flex-col items-center justify-between px-4 py-10 sm:py-12 pointer-events-none">
          <div className="text-center max-w-xl bg-slate-950/55 backdrop-blur-md border border-white/10 rounded-2xl px-7 py-6 pointer-events-auto">
            <p className="text-xs font-medium text-amber-300/95 mb-2">
              2-minute survival · One crash ends the run
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white [text-wrap:balance]">
              Survive two minutes at speed.
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-slate-200/90 leading-relaxed">
              Pick up gold coins and cyan boosters (+25% charge) along the lanes. Hold Boost for 1.5× speed and 1.5× score until the 2:00 clock hits zero.
            </p>

            {/* Segmented difficulty & time-of-day controls */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <div className="inline-flex items-center gap-1 rounded-lg bg-black/35 p-1 border border-white/10">
                {DIFFICULTIES.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => engineRef.current?.setDifficulty(mode)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      hud.difficulty === mode
                        ? 'bg-white text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {DIFFICULTY_CONFIGS[mode].label}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center gap-1 rounded-lg bg-black/35 p-1 border border-white/10">
                {TIMES_OF_DAY.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => engineRef.current?.setTimeOfDay(t.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      hud.timeOfDay === t.id
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => engineRef.current?.startGame()}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-400 hover:bg-amber-300 active:scale-[0.98] px-7 py-3 text-sm font-bold text-slate-950 transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Start Driving</span>
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.toggleMute()}
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              >
                {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-slate-300/90">
              <span>{DIFFICULTY_CONFIGS[hud.difficulty].description}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Best {hud.bestScore.toLocaleString()}</span>
            </div>
          </div>

          {/* Quiet key bindings caption pinned gently above bottom edge */}
          <div className="bg-slate-950/60 backdrop-blur-sm border border-white/10 rounded-lg px-4 py-2 text-xs text-slate-200/90">
            ← → or A / D to change lanes · ↑ / W boost · ↓ / S brake · Swipe or tap sides on mobile
          </div>
        </div>
      )}

      {/* Pause Overlay */}
      {hud.phase === 'PAUSED' && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm px-4">
          <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-slate-900/95 p-6 text-center">
            <h2 className="font-display text-2xl font-bold text-white">Paused</h2>
            <p className="mt-1 text-sm text-slate-300">
              {formatClock(hud.timeRemainingSec)} left · {hud.score.toLocaleString()} pts
            </p>
            <div className="mt-5 flex items-center justify-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-lg bg-slate-950 p-1 border border-white/10">
                {TIMES_OF_DAY.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => engineRef.current?.setTimeOfDay(t.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      hud.timeOfDay === t.id
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="w-full rounded-lg bg-amber-400 hover:bg-amber-300 py-2.5 text-sm font-bold text-slate-950 transition-colors cursor-pointer"
              >
                Resume Driving
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => engineRef.current?.startGame()}
                  className="rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 py-2.5 text-sm font-medium text-white transition-colors cursor-pointer"
                >
                  Restart
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.returnToTitle()}
                  className="rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 py-2.5 text-sm font-medium text-slate-200 transition-colors cursor-pointer"
                >
                  Title Screen
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Victory Overlay — Survived Full 2:00 */}
      {hud.phase === 'VICTORY' && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm px-4">
          <div className="w-full max-w-md rounded-2xl border border-emerald-400/30 bg-slate-900/95 p-7 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-300">
              <Trophy className="h-6 w-6" />
            </div>
            <p className="text-xs font-medium text-emerald-300">
              {hud.isNewBest ? 'Survived 2:00 · New personal best' : 'Survived full 2:00 run'}
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold text-white tabular-nums">
              {hud.score.toLocaleString()} pts
            </h2>
            <p className="mt-1.5 text-sm text-slate-300">
              Clean run — zero crashes through {hud.distanceKm.toFixed(2)} km of traffic.
            </p>

            <div className="mt-6 grid grid-cols-4 divide-x divide-white/10 rounded-xl border border-white/10 bg-slate-950/60 py-3.5">
              <div>
                <div className="text-[11px] text-slate-400">Best</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-amber-300 tabular-nums">
                  {hud.bestScore.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Boosters</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-sky-300 tabular-nums">
                  {hud.boostersCollected}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Coins</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-amber-300 tabular-nums">
                  {hud.coins}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Near miss</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-white tabular-nums">
                  {hud.nearMisses}
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.startGame()}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-amber-400 hover:bg-amber-300 py-3 text-sm font-bold text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Drive Again</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 px-5 py-3 text-sm font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                Settings
              </button>
            </div>
            <p className="mt-3 text-xs text-slate-400">Press Space or Enter to run it back</p>
          </div>
        </div>
      )}

      {/* Game Over Overlay — Immediate 1-crash end */}
      {hud.phase === 'GAME_OVER' && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm px-4">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900/95 p-7 text-center">
            <p className="text-xs font-medium text-red-400">
              {hud.isNewBest ? 'Crash · New personal best' : 'Crash · Game over'}
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold text-white tabular-nums">
              {hud.score.toLocaleString()} pts
            </h2>
            <p className="mt-1.5 text-sm text-slate-300">
              Survived <span className="font-mono font-semibold text-white">{formatClock(hud.survivedSec)}</span> of {formatClock(hud.survivalDurationSec)}
              {hud.crashReason ? ` · ${hud.crashReason}` : ''}
            </p>

            <div className="mt-6 grid grid-cols-4 divide-x divide-white/10 rounded-xl border border-white/10 bg-slate-950/60 py-3.5">
              <div>
                <div className="text-[11px] text-slate-400">Best</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-amber-300 tabular-nums">
                  {hud.bestScore.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Boosters</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-sky-300 tabular-nums">
                  {hud.boostersCollected}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Coins</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-amber-300 tabular-nums">
                  {hud.coins}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Near miss</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-white tabular-nums">
                  {hud.nearMisses}
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.startGame()}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-amber-400 hover:bg-amber-300 py-3 text-sm font-bold text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Drive Again</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 px-5 py-3 text-sm font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                Settings
              </button>
            </div>
            <p className="mt-3 text-xs text-slate-400">Press Space or Enter to restart instantly</p>
          </div>
        </div>
      )}
    </div>
  );
}
