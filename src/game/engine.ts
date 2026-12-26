import { GameAudio } from './audio';
import { HighwayRenderer } from './renderer';
import {
  CarPalette,
  DIFFICULTY_CONFIGS,
  DifficultyMode,
  GamePhase,
  HudSnapshot,
  LaneIndex,
  ROAD_CONSTANTS,
  RoadsideProp,
  TimeOfDay,
  TrafficCar,
  VEHICLE_SPECS,
  VehicleKind,
  WorldSnapshot,
} from './types';

const CAR_PALETTES: CarPalette[] = [
  { body: '#e2e8f0', bodyDark: '#94a3b8', bodyHighlight: '#f8fafc', roof: '#f1f5f9', trim: '#1e293b', plate: '#f8fafc' }, // Pearl White
  { body: '#64748b', bodyDark: '#334155', bodyHighlight: '#94a3b8', roof: '#7c8aa0', trim: '#0f172a', plate: '#f1f5f9' }, // Metallic Silver/Slate
  { body: '#2563eb', bodyDark: '#1d4ed8', bodyHighlight: '#60a5fa', roof: '#3b82f6', trim: '#172554', plate: '#f8fafc' }, // Cobalt Blue
  { body: '#0f766e', bodyDark: '#115e59', bodyHighlight: '#2dd4bf', roof: '#14b8a6', trim: '#0f172a', plate: '#f8fafc' }, // Teal
  { body: '#374151', bodyDark: '#1f2937', bodyHighlight: '#6b7280', roof: '#4b5563', trim: '#111827', plate: '#e2e8f0' }, // Graphite
  { body: '#d97706', bodyDark: '#b45309', bodyHighlight: '#fbbf24', roof: '#f59e0b', trim: '#1f2937', plate: '#fef3c7' }, // Amber Bronze
  { body: '#7c2d12', bodyDark: '#431407', bodyHighlight: '#c2410c', roof: '#9a3412', trim: '#1c1917', plate: '#f8fafc' }, // Burgundy
];

const TAXI_PALETTE: CarPalette = {
  body: '#facc15',
  bodyDark: '#ca8a04',
  bodyHighlight: '#fef08a',
  roof: '#eab308',
  trim: '#1f2937',
  plate: '#fef9c3',
};

const TRUCK_PALETTES: CarPalette[] = [
  { body: '#f1f5f9', bodyDark: '#cbd5e1', bodyHighlight: '#ffffff', roof: '#e2e8f0', trim: '#334155', plate: '#f8fafc' },
  { body: '#e5e7eb', bodyDark: '#9ca3af', bodyHighlight: '#f9fafb', roof: '#d1d5db', trim: '#1f2937', plate: '#f8fafc' },
  { body: '#dbeafe', bodyDark: '#93c5fd', bodyHighlight: '#eff6ff', roof: '#bfdbfe', trim: '#1e3a8a', plate: '#f8fafc' },
];

const VAN_PALETTES: CarPalette[] = [
  { body: '#f8fafc', bodyDark: '#cbd5e1', bodyHighlight: '#ffffff', roof: '#e2e8f0', trim: '#1e293b', plate: '#f8fafc' },
  { body: '#475569', bodyDark: '#1e293b', bodyHighlight: '#64748b', roof: '#334155', trim: '#0f172a', plate: '#f1f5f9' },
  { body: '#1e40af', bodyDark: '#1e3a8a', bodyHighlight: '#3b82f6', roof: '#1d4ed8', trim: '#0f172a', plate: '#f8fafc' },
];

const LANES: LaneIndex[] = [-1, 0, 1];

function laneToX(lane: LaneIndex): number {
  return lane * ROAD_CONSTANTS.LANE_WIDTH;
}

function loadBestScore(diff: DifficultyMode): number {
  try {
    const raw = localStorage.getItem(`lanerush_best_${diff}`);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(diff: DifficultyMode, score: number): void {
  try {
    localStorage.setItem(`lanerush_best_${diff}`, String(Math.floor(score)));
  } catch {
    // ignore storage errors
  }
}

export class HighwayGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new HighwayRenderer();
  private audio = new GameAudio();
  private onHudUpdate: (hud: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTime = 0;
  private hudEmitAccum = 0;
  private idCounter = 1;

  private width = 1280;
  private height = 720;
  private dpr = 1;

  private difficulty: DifficultyMode = 'highway';
  private timeOfDay: TimeOfDay = 'sunset';

  private world: WorldSnapshot;
  private score = 0;
  private bestScore = 0;
  private coinsCollected = 0;
  private boostersCollected = 0;
  private nearMisses = 0;
  private combo = 0;
  private comboTimer = 0;
  private survivalElapsed = 0;
  private isNewBest = false;
  private crashReason = '';

  private spawnTimer = 0.8;
  private coinTimer = 1.6;
  private boosterTimer = 5.2;
  private curveTimer = 4.0;
  private propSpawnCursor = 0;
  private lastSafeLane: LaneIndex = 0;
  private bufferedLaneDelta: -1 | 0 | 1 = 0;
  private bufferTimer = 0;

  // Held input flags
  private brakeHeld = false;
  private boostHeld = false;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (hud: HudSnapshot) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;
    this.bestScore = loadBestScore(this.difficulty);
    this.world = this.createInitialWorld('TITLE');
    this.seedInitialProps();
    this.seedTitleTraffic();
    this.emitHud();
  }

  private createInitialWorld(phase: GamePhase): WorldSnapshot {
    const cfg = DIFFICULTY_CONFIGS[this.difficulty];
    return {
      phase,
      timeOfDay: this.timeOfDay,
      roadOffset: 0,
      curve: 0,
      curveTarget: 0,
      player: {
        lane: 0,
        x: 0,
        vx: 0,
        roll: 0,
        yaw: 0,
        speed: cfg.baseSpeed,
        braking: false,
        boosting: false,
        boostCharge: 65,
        blinkTimer: 0,
        blinkDir: 0,
        crashed: false,
        crashSpin: 0,
      },
      traffic: [],
      coins: [],
      boosters: [],
      props: [],
      particles: [],
      callouts: [],
      screenShake: 0,
      hitFlash: 0,
      boostFlash: 0,
      distance: 0,
      elapsed: 0,
    };
  }

  public resize(width: number, height: number): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(320, width);
    this.height = Math.max(320, height);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.renderer.render(this.ctx, this.width, this.height, this.world);
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      // Clamp dt to prevent huge jumps when switching tabs
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.update(dt);
      this.renderer.render(this.ctx, this.width, this.height, this.world);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.audio.dispose();
  }

  public getPhase(): GamePhase {
    return this.world.phase;
  }

  public startGame(): void {
    this.audio.unlock();
    this.score = 0;
    this.coinsCollected = 0;
    this.boostersCollected = 0;
    this.nearMisses = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.survivalElapsed = 0;
    this.isNewBest = false;
    this.crashReason = '';
    this.spawnTimer = 0.65;
    this.coinTimer = 1.4;
    this.boosterTimer = 5.5;
    this.curveTimer = 5.5;
    this.lastSafeLane = 0;
    this.bufferedLaneDelta = 0;
    this.bufferTimer = 0;
    this.brakeHeld = false;
    this.boostHeld = false;
    this.bestScore = loadBestScore(this.difficulty);

    this.world = this.createInitialWorld('PLAYING');
    this.seedInitialProps();
    // Place welcoming starter traffic, coins, and an early booster pickup
    this.spawnSingleCar(-1, 95, 22);
    this.spawnSingleCar(1, 138, 24);
    this.spawnCoinTrail(0, 58, 4);
    this.spawnBoosterPickup(0, 118);
    this.emitHud();
  }

  public togglePause(): void {
    if (this.world.phase === 'PLAYING') {
      this.world.phase = 'PAUSED';
      this.audio.updateEngine(0, false, false, false);
      this.emitHud();
    } else if (this.world.phase === 'PAUSED') {
      this.world.phase = 'PLAYING';
      this.lastTime = performance.now();
      this.emitHud();
    }
  }

  public returnToTitle(): void {
    this.world = this.createInitialWorld('TITLE');
    this.seedInitialProps();
    this.seedTitleTraffic();
    this.audio.updateEngine(0, false, false, false);
    this.emitHud();
  }

  public setDifficulty(diff: DifficultyMode): void {
    this.difficulty = diff;
    this.bestScore = loadBestScore(diff);
    if (this.world.phase === 'TITLE') {
      const cfg = DIFFICULTY_CONFIGS[diff];
      this.world.player.speed = cfg.baseSpeed;
    }
    this.emitHud();
  }

  public setTimeOfDay(mode: TimeOfDay): void {
    this.timeOfDay = mode;
    this.world.timeOfDay = mode;
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitHud();
  }

  public shiftLane(delta: -1 | 1): void {
    if (this.world.phase !== 'PLAYING' || this.world.player.crashed) return;
    this.audio.unlock();
    const target = this.world.player.lane + delta;
    if (target >= -1 && target <= 1) {
      // Allow crisp rapid double-taps if nearly settled, otherwise buffer briefly
      const distToTarget = Math.abs(this.world.player.x - laneToX(this.world.player.lane));
      if (distToTarget > ROAD_CONSTANTS.LANE_WIDTH * 0.52) {
        this.bufferedLaneDelta = delta;
        this.bufferTimer = 0.16;
        return;
      }
      this.executeLaneChange(target as LaneIndex, delta);
    }
  }

  private executeLaneChange(target: LaneIndex, delta: -1 | 1): void {
    this.world.player.lane = target;
    this.world.player.blinkDir = delta;
    this.world.player.blinkTimer = 0.52;
    this.audio.playLaneChange();

    // Subtle tire dust puff on sharp lane shift
    const side = delta > 0 ? -0.75 : 0.75;
    for (let i = 0; i < 4; i++) {
      this.world.particles.push({
        x: this.world.player.x + side + (Math.random() - 0.5) * 0.4,
        y: 0.14,
        z: ROAD_CONSTANTS.PLAYER_Z - 1.1,
        vx: -delta * (1.2 + Math.random() * 1.4),
        vy: 0.6 + Math.random() * 0.8,
        vz: -4 - Math.random() * 3,
        life: 0.28 + Math.random() * 0.14,
        maxLife: 0.42,
        size: 0.26 + Math.random() * 0.18,
        color: 'rgba(226, 232, 240, 0.7)',
        kind: 'smoke',
      });
    }
  }

  public setBrake(held: boolean): void {
    this.brakeHeld = held;
  }

  public setBoost(held: boolean): void {
    if (held) this.audio.unlock();
    this.boostHeld = held;
  }

  private seedInitialProps(): void {
    this.world.props = [];
    this.propSpawnCursor = 0;
    for (let z = 6; z < ROAD_CONSTANTS.HORIZON_Z; z += 9) {
      this.spawnPropPair(z);
    }
  }

  private spawnPropPair(z: number): void {
    for (const side of [-1, 1] as const) {
      const r = Math.random();
      let kind: RoadsideProp['kind'] = 'tree_pine';
      let offsetX = 2.6 + Math.random() * 5.8;
      let scale = 0.82 + Math.random() * 0.52;

      if (r < 0.36) {
        kind = 'tree_pine';
      } else if (r < 0.62) {
        kind = 'tree_broad';
      } else if (r < 0.78) {
        kind = 'bush';
        offsetX = 1.6 + Math.random() * 2.5;
        scale = 0.7 + Math.random() * 0.45;
      } else if (r < 0.88) {
        kind = 'sign_board';
        offsetX = 1.3 + Math.random() * 0.9;
        scale = 0.92;
      } else {
        kind = 'building';
        offsetX = 9.5 + Math.random() * 8.5;
        scale = 1.0 + Math.random() * 0.6;
      }

      this.world.props.push({
        id: this.idCounter++,
        side,
        offsetX,
        z,
        kind,
        scale,
        colorSeed: Math.random(),
      });
    }
  }

  private seedTitleTraffic(): void {
    this.spawnSingleCar(-1, 58, 22);
    this.spawnSingleCar(1, 102, 20);
    this.spawnSingleCar(0, 148, 23);
  }

  private pickVehicleKind(): VehicleKind {
    const entries = Object.values(VEHICLE_SPECS);
    const totalWeight = entries.reduce((sum, s) => sum + s.weight, 0);
    let r = Math.random() * totalWeight;
    for (const spec of entries) {
      r -= spec.weight;
      if (r <= 0) return spec.kind;
    }
    return 'sedan';
  }

  private pickPalette(kind: VehicleKind): CarPalette {
    if (kind === 'taxi') return TAXI_PALETTE;
    if (kind === 'truck') return TRUCK_PALETTES[Math.floor(Math.random() * TRUCK_PALETTES.length)];
    if (kind === 'van') return VAN_PALETTES[Math.floor(Math.random() * VAN_PALETTES.length)];
    return CAR_PALETTES[Math.floor(Math.random() * CAR_PALETTES.length)];
  }

  private spawnSingleCar(lane: LaneIndex, z: number, speedOverride?: number): TrafficCar {
    const kind = this.pickVehicleKind();
    const spec = VEHICLE_SPECS[kind];
    const [minS, maxS] = spec.baseSpeedRange;
    const speed = speedOverride ?? minS + Math.random() * (maxS - minS);

    const car: TrafficCar = {
      id: this.idCounter++,
      kind,
      lane,
      targetLane: lane,
      x: laneToX(lane),
      z,
      speed,
      cruiseSpeed: speed,
      width: spec.width,
      length: spec.length,
      height: spec.height,
      palette: this.pickPalette(kind),
      nearMissAwarded: false,
      braking: false,
      laneRoll: 0,
      blinkTimer: 0,
      blinkDir: 0,
    };
    this.world.traffic.push(car);
    return car;
  }

  /**
   * Guaranteed-solvable traffic wave spawner:
   * Always leaves at least 1 lane completely open and adjacent-reachable
   * so players never encounter an impossible 3-lane wall.
   */
  private spawnTrafficWave(): void {
    const cfg = DIFFICULTY_CONFIGS[this.difficulty];
    const zBase = ROAD_CONSTANTS.SPAWN_Z_MIN + Math.random() * (ROAD_CONSTANTS.SPAWN_Z_MAX - ROAD_CONSTANTS.SPAWN_Z_MIN);

    // Inspect existing cars near the spawn zone
    const occupiedNearSpawn = new Set<LaneIndex>();
    for (const c of this.world.traffic) {
      if (c.z > ROAD_CONSTANTS.SPAWN_Z_MIN - 34) {
        occupiedNearSpawn.add(c.lane);
      }
    }

    // Choose a guaranteed safe lane reachable from lastSafeLane
    const reachableSafe = LANES.filter(
      (l) => !occupiedNearSpawn.has(l) && Math.abs(l - this.lastSafeLane) <= 1
    );
    const fallbackSafe = LANES.filter((l) => !occupiedNearSpawn.has(l));
    const safePool = reachableSafe.length > 0 ? reachableSafe : fallbackSafe;
    if (safePool.length === 0) return; // Spawn band crowded; skip wave to preserve fairness!

    const safeLane = safePool[Math.floor(Math.random() * safePool.length)];
    this.lastSafeLane = safeLane;

    // Candidate lanes for spawning cars (excluding safeLane and already-occupied lanes)
    const candidates = LANES.filter((l) => l !== safeLane && !occupiedNearSpawn.has(l));
    if (candidates.length === 0) return;

    // Shuffle candidates
    candidates.sort(() => Math.random() - 0.5);

    const progress = Math.min(1, this.world.distance / 3200);
    const spawnTwo =
      candidates.length >= 2 && Math.random() < cfg.doubleCarChance + progress * 0.16;

    const count = spawnTwo ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const lane = candidates[i];
      const stagger = i === 0 ? 0 : (Math.random() - 0.5) * 14;
      this.spawnSingleCar(lane, zBase + stagger);
    }
  }

  private spawnCoinTrail(lane: LaneIndex, startZ: number, count: number): void {
    // Skip if a car sits right on top of this trail
    for (const c of this.world.traffic) {
      if (c.lane === lane && c.z > startZ - 8 && c.z < startZ + count * 8.5 + 8) {
        return;
      }
    }
    for (let i = 0; i < count; i++) {
      this.world.coins.push({
        id: this.idCounter++,
        lane,
        x: laneToX(lane),
        z: startZ + i * 8.2,
        collected: false,
        phase: i * 0.45,
      });
    }
  }

  private spawnBoosterPickup(lane: LaneIndex, z: number): void {
    // Avoid overlapping a car or coin right on the same spot
    for (const c of this.world.traffic) {
      if (c.lane === lane && Math.abs(c.z - z) < 12) return;
    }
    for (const coin of this.world.coins) {
      if (coin.lane === lane && Math.abs(coin.z - z) < 6) return;
    }
    this.world.boosters.push({
      id: this.idCounter++,
      lane,
      x: laneToX(lane),
      z,
      collected: false,
      phase: Math.random() * Math.PI * 2,
    });
  }

  private getActiveScoreMultiplier(): number {
    // Strictly 1.0x normal, 1.5x while applying boost
    return this.world.player.boosting ? 1.5 : 1;
  }

  private update(dt: number): void {
    const world = this.world;
    if (world.phase === 'PAUSED') return;

    world.elapsed += dt;
    world.screenShake = Math.max(0, world.screenShake - dt * 3.8);
    world.hitFlash = Math.max(0, world.hitFlash - dt * 2.4);
    world.boostFlash = Math.max(0, world.boostFlash - dt * 3.2);

    const cfg = DIFFICULTY_CONFIGS[this.difficulty];
    const player = world.player;

    // Gentle highway curvature modulation
    this.curveTimer -= dt;
    if (this.curveTimer <= 0) {
      this.curveTimer = 4.5 + Math.random() * 5.0;
      const r = Math.random();
      if (r < 0.34) {
        world.curveTarget = 0;
      } else {
        world.curveTarget = (Math.random() * 2 - 1) * 0.72;
      }
    }
    world.curve += (world.curveTarget - world.curve) * Math.min(1, dt * 0.52);

    // Handle Title Demo autopilot OR Active Gameplay OR Crash coast-down
    if (world.phase === 'TITLE') {
      player.speed = 32;
      this.updateTitleAutopilot(dt);
      this.audio.updateEngine(0, false, false, false);
    } else if (world.phase === 'PLAYING') {
      const ramp = Math.min(1, world.distance / 4200);
      const cruiseTarget = cfg.baseSpeed + (cfg.maxSpeed - cfg.baseSpeed) * ramp;

      const canBoost = this.boostHeld && player.boostCharge > 2;
      player.boosting = canBoost;
      player.braking = this.brakeHeld && !canBoost;

      let targetSpeed = cruiseTarget;
      if (canBoost) {
        targetSpeed = cruiseTarget * 1.5;
        player.boostCharge = Math.max(0, player.boostCharge - dt * 32);
        world.boostFlash = Math.min(1, world.boostFlash + dt * 6);
      } else {
        player.boostCharge = Math.min(100, player.boostCharge + dt * 3.6);
        if (player.braking) {
          targetSpeed = Math.max(20, cruiseTarget * 0.6);
        }
      }

      const accel = player.boosting ? 26 : player.braking ? 38 : 14;
      player.speed += (targetSpeed - player.speed) * Math.min(1, dt * (accel / 12));

      // Update survival countdown timer (2 minutes)
      this.survivalElapsed += dt;
      if (this.survivalElapsed >= ROAD_CONSTANTS.SURVIVAL_DURATION_SEC) {
        this.survivalElapsed = ROAD_CONSTANTS.SURVIVAL_DURATION_SEC;
        this.handleVictory();
        return;
      }

      // Update score by forward distance using live multiplier (boost gives 2x–3x!)
      const distStep = player.speed * dt;
      world.distance += distStep;
      this.score += distStep * 0.85 * this.getActiveScoreMultiplier();

      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.combo = 0;
      }

      // Engine sound scales with speed
      const speedRatio = (player.speed - 18) / (cfg.maxSpeed + 18);
      this.audio.updateEngine(speedRatio, true, player.boosting, player.braking);
    } else if (world.phase === 'GAME_OVER') {
      player.speed = Math.max(0, player.speed - dt * 28);
      player.crashSpin *= Math.pow(0.25, dt);
      this.audio.updateEngine(0, false, false, false);
    } else if (world.phase === 'VICTORY') {
      player.boosting = false;
      player.braking = true;
      player.speed = Math.max(0, player.speed - dt * 16);
      this.audio.updateEngine(0, false, false, false);
    }

    // Consume buffered lane change
    if (this.bufferTimer > 0 && world.phase === 'PLAYING') {
      this.bufferTimer -= dt;
      const distToTarget = Math.abs(player.x - laneToX(player.lane));
      if (distToTarget < ROAD_CONSTANTS.LANE_WIDTH * 0.36) {
        const nextLane = player.lane + this.bufferedLaneDelta;
        if (nextLane >= -1 && nextLane <= 1) {
          this.executeLaneChange(nextLane as LaneIndex, this.bufferedLaneDelta as -1 | 1);
        }
        this.bufferedLaneDelta = 0;
        this.bufferTimer = 0;
      } else if (this.bufferTimer <= 0) {
        this.bufferedLaneDelta = 0;
      }
    }

    // Smooth critically-damped lateral lane movement + natural chassis roll
    const targetX = laneToX(player.lane);
    const dx = targetX - player.x;
    const prevX = player.x;
    player.x += dx * Math.min(1, dt * 15.5);
    player.vx = (player.x - prevX) / dt;
    // Slight chassis lean into the turn (capped cleanly so it never looks cartoonish)
    const targetRoll = Math.max(-0.085, Math.min(0.085, player.vx * 0.0046));
    player.roll += (targetRoll - player.roll) * Math.min(1, dt * 14);
    if (player.blinkTimer > 0) player.blinkTimer = Math.max(0, player.blinkTimer - dt);

    // Advance road scroll
    world.roadOffset += player.speed * dt;

    // Emit boost flame trail particles
    if (player.boosting && world.phase === 'PLAYING' && Math.random() < 0.75) {
      for (const side of [-0.62, 0.62]) {
        world.particles.push({
          x: player.x + side,
          y: 0.32,
          z: ROAD_CONSTANTS.PLAYER_Z - 1.6,
          vx: (Math.random() - 0.5) * 0.4,
          vy: (Math.random() - 0.5) * 0.2,
          vz: -14 - Math.random() * 8,
          life: 0.16,
          maxLife: 0.16,
          size: 0.16 + Math.random() * 0.12,
          color: Math.random() > 0.4 ? '#38bdf8' : '#e0f2fe',
          kind: 'flame',
        });
      }
    }

    // Update roadside props scrolling backward relative to player
    for (const prop of world.props) {
      prop.z -= player.speed * dt;
    }
    world.props = world.props.filter((p) => p.z > -10);
    this.propSpawnCursor += player.speed * dt;
    if (this.propSpawnCursor >= 9.2) {
      this.propSpawnCursor -= 9.2;
      this.spawnPropPair(ROAD_CONSTANTS.HORIZON_Z);
    }

    // Spawn traffic waves
    if (world.phase === 'PLAYING' || world.phase === 'TITLE') {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTrafficWave();
        const ramp = Math.min(1, world.distance / 3800);
        const minI = cfg.spawnIntervalMin * (1 - ramp * 0.18);
        const maxI = cfg.spawnIntervalMax * (1 - ramp * 0.2);
        const interval = minI + Math.random() * Math.max(0.18, maxI - minI);
        this.spawnTimer = world.phase === 'TITLE' ? 1.2 : interval;
      }

      if (world.phase === 'PLAYING') {
        this.coinTimer -= dt;
        if (this.coinTimer <= 0) {
          this.coinTimer = 2.6 + Math.random() * 2.2;
          this.spawnCoinTrail(this.lastSafeLane, ROAD_CONSTANTS.SPAWN_Z_MIN - 15, 3 + Math.floor(Math.random() * 3));
        }

        this.boosterTimer -= dt;
        if (this.boosterTimer <= 0) {
          this.boosterTimer = 6.2 + Math.random() * 3.8;
          this.spawnBoosterPickup(this.lastSafeLane, ROAD_CONSTANTS.SPAWN_Z_MIN - 6);
        }
      }
    }

    // Update traffic cars (same-lane safe spacing + collision + near-miss detection)
    this.updateTraffic(dt);

    // Update coins & collectible boosters
    this.updateCoins(dt);
    this.updateBoosters(dt);

    // Update particles & floating callouts
    this.updateParticlesAndCallouts(dt);

    // Throttled HUD React sync (~20fps for crisp smooth speedometer without React churn)
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateTitleAutopilot(dt: number): void {
    const player = this.world.player;
    // Scan ahead for cars in current lane and smoothly switch to a clear lane
    const danger = this.world.traffic.find(
      (c) => c.lane === player.lane && c.z > 2 && c.z < 52
    );
    if (danger) {
      const safe = LANES.filter((l) => {
        if (Math.abs(l - player.lane) !== 1) return false;
        return !this.world.traffic.some((c) => c.lane === l && c.z > -6 && c.z < 56);
      });
      if (safe.length > 0) {
        const chosen = safe[Math.floor(Math.random() * safe.length)];
        player.blinkDir = chosen > player.lane ? 1 : -1;
        player.blinkTimer = 0.5;
        player.lane = chosen;
      }
    }
    void dt;
  }

  private updateTraffic(dt: number): void {
    const traffic = this.world.traffic;
    const player = this.world.player;

    // Sort by z descending (lead cars first) so trailing cars smoothly brake behind slower leads
    traffic.sort((a, b) => b.z - a.z);

    for (let i = 0; i < traffic.length; i++) {
      const car = traffic[i];

      // Check closest car ahead in the same lane
      let desiredSpeed = car.cruiseSpeed;
      car.braking = false;
      for (let j = i - 1; j >= 0; j--) {
        const ahead = traffic[j];
        if (ahead.lane !== car.lane) continue;
        const gap = ahead.z - car.z - (ahead.length + car.length) * 0.5;
        if (gap < 14) {
          desiredSpeed = Math.min(desiredSpeed, Math.max(8, ahead.speed - (gap < 6 ? 3 : 0)));
          car.braking = true;
          break;
        }
      }

      car.speed += (desiredSpeed - car.speed) * Math.min(1, dt * 4.5);
      // Relative motion toward camera: player moves forward at player.speed, traffic moves forward at car.speed
      car.z -= (player.speed - car.speed) * dt;
      if (car.blinkTimer > 0) car.blinkTimer = Math.max(0, car.blinkTimer - dt);

      // Collision & Near-Miss detection during active gameplay
      if (this.world.phase === 'PLAYING' && !player.crashed) {
        const combinedHalfW =
          (ROAD_CONSTANTS.PLAYER_WIDTH + car.width) * 0.5 * ROAD_CONSTANTS.HITBOX_WIDTH_FORGIVENESS;
        const combinedHalfL =
          (ROAD_CONSTANTS.PLAYER_LENGTH + car.length) * 0.5 * ROAD_CONSTANTS.HITBOX_LENGTH_FORGIVENESS;

        const overlapX = Math.abs(player.x - car.x) < combinedHalfW;
        const overlapZ = Math.abs(ROAD_CONSTANTS.PLAYER_Z - car.z) < combinedHalfL;

        if (overlapX && overlapZ) {
          this.handleImpact(car);
        } else if (
          !car.nearMissAwarded &&
          car.z < ROAD_CONSTANTS.PLAYER_Z - 1.2 &&
          car.z > ROAD_CONSTANTS.PLAYER_Z - 8.5
        ) {
          const latDist = Math.abs(player.x - car.x);
          if (latDist < ROAD_CONSTANTS.LANE_WIDTH * 1.12 && latDist >= combinedHalfW * 0.9) {
            car.nearMissAwarded = true;
            this.triggerNearMiss(car);
          }
        }
      }
    }

    this.world.traffic = traffic.filter((c) => c.z > ROAD_CONSTANTS.DESPAWN_Z);
  }

  private triggerNearMiss(car: TrafficCar): void {
    this.nearMisses += 1;
    this.combo = Math.min(12, this.combo + 1);
    this.comboTimer = 4.2;
    const pts = Math.round(
      120 * (1 + (this.combo - 1) * 0.25) * this.getActiveScoreMultiplier()
    );
    this.score += pts;
    this.world.player.boostCharge = Math.min(100, this.world.player.boostCharge + 14);
    this.audio.playNearMiss(this.combo);

    // Subtle spark burst between cars
    const midX = (this.world.player.x + car.x) * 0.5;
    for (let i = 0; i < 8; i++) {
      this.world.particles.push({
        x: midX,
        y: 0.65,
        z: ROAD_CONSTANTS.PLAYER_Z - 0.5,
        vx: (Math.random() - 0.5) * 4,
        vy: 1 + Math.random() * 2.5,
        vz: -5 - Math.random() * 6,
        life: 0.26,
        maxLife: 0.26,
        size: 0.08 + Math.random() * 0.06,
        color: '#fde047',
        kind: 'spark',
      });
    }

    const screenXRatio = Math.max(0.22, Math.min(0.78, 0.5 + this.world.player.x * 0.032));
    this.world.callouts.push({
      id: this.idCounter++,
      text: this.combo >= 3 ? `NEAR MISS ×${this.combo}` : 'NEAR MISS',
      subtext: `+${pts}`,
      color: '#fbbf24',
      screenXRatio,
      screenYRatio: 0.58,
      life: 1.0,
      maxLife: 1.0,
    });
  }

  private handleVictory(): void {
    const player = this.world.player;
    player.boosting = false;
    player.braking = true;
    this.world.phase = 'VICTORY';
    this.audio.playVictory();
    this.audio.updateEngine(0, false, false, false);

    // Survival completion bonus
    this.score += 1000 * DIFFICULTY_CONFIGS[this.difficulty].scoreMultiplier;
    const finalScore = Math.floor(this.score);
    if (finalScore > this.bestScore) {
      this.bestScore = finalScore;
      this.isNewBest = true;
      saveBestScore(this.difficulty, finalScore);
    }

    this.emitHud();
  }

  private handleImpact(car: TrafficCar): void {
    const player = this.world.player;
    this.combo = 0;
    this.comboTimer = 0;
    this.world.screenShake = 1.0;
    this.world.hitFlash = 0.9;

    // Impact sparks & debris
    for (let i = 0; i < 20; i++) {
      this.world.particles.push({
        x: (player.x + car.x) * 0.5 + (Math.random() - 0.5) * 0.8,
        y: 0.6 + Math.random() * 0.6,
        z: ROAD_CONSTANTS.PLAYER_Z + 1.2,
        vx: (Math.random() - 0.5) * 9,
        vy: 2 + Math.random() * 5,
        vz: -2 + Math.random() * 8,
        life: 0.45 + Math.random() * 0.3,
        maxLife: 0.75,
        size: 0.1 + Math.random() * 0.14,
        color: i % 3 === 0 ? '#ef4444' : i % 2 === 0 ? '#fbbf24' : '#f8fafc',
        kind: 'debris',
      });
    }

    // Immediate single-crash Game Over (no multi-hit bumpers)
    this.audio.playCrash();
    player.crashed = true;
    player.boosting = false;
    player.crashSpin = player.x > car.x ? 0.24 : -0.24;
    this.world.phase = 'GAME_OVER';
    const label = car.kind.charAt(0).toUpperCase() + car.kind.slice(1);
    this.crashReason = `Clipped a ${label.toLowerCase()} in the ${
      car.lane === -1 ? 'left' : car.lane === 0 ? 'center' : 'right'
    } lane`;

    const finalScore = Math.floor(this.score);
    if (finalScore > this.bestScore) {
      this.bestScore = finalScore;
      this.isNewBest = true;
      saveBestScore(this.difficulty, finalScore);
    }

    this.emitHud();
  }

  private updateCoins(dt: number): void {
    const player = this.world.player;
    for (const coin of this.world.coins) {
      coin.z -= player.speed * dt;
      if (this.world.phase === 'PLAYING' && !coin.collected && !player.crashed) {
        if (
          Math.abs(coin.z - ROAD_CONSTANTS.PLAYER_Z) < 2.9 &&
          Math.abs(coin.x - player.x) < 1.7
        ) {
          coin.collected = true;
          this.coinsCollected += 1;
          this.score += Math.round(50 * this.getActiveScoreMultiplier());
          player.boostCharge = Math.min(100, player.boostCharge + 8);
          this.audio.playCoin(this.combo);

          for (let i = 0; i < 6; i++) {
            this.world.particles.push({
              x: coin.x,
              y: 0.9,
              z: coin.z,
              vx: (Math.random() - 0.5) * 4,
              vy: 1.5 + Math.random() * 2.5,
              vz: -4,
              life: 0.28,
              maxLife: 0.28,
              size: 0.1,
              color: '#fde047',
              kind: 'spark',
            });
          }
        }
      }
    }
    this.world.coins = this.world.coins.filter((c) => !c.collected && c.z > -8);
  }

  private updateBoosters(dt: number): void {
    const player = this.world.player;
    for (const booster of this.world.boosters) {
      booster.z -= player.speed * dt;
      if (this.world.phase === 'PLAYING' && !booster.collected && !player.crashed) {
        if (
          Math.abs(booster.z - ROAD_CONSTANTS.PLAYER_Z) < 3.2 &&
          Math.abs(booster.x - player.x) < 1.9
        ) {
          booster.collected = true;
          this.boostersCollected += 1;
          player.boostCharge = Math.min(100, player.boostCharge + 25);
          const pts = Math.round(100 * this.getActiveScoreMultiplier());
          this.score += pts;
          this.audio.playBoosterPickup();

          for (let i = 0; i < 12; i++) {
            this.world.particles.push({
              x: booster.x,
              y: 1.0,
              z: booster.z,
              vx: (Math.random() - 0.5) * 6,
              vy: 1.2 + Math.random() * 3.2,
              vz: -4 - Math.random() * 3,
              life: 0.36,
              maxLife: 0.36,
              size: 0.12,
              color: i % 2 === 0 ? '#38bdf8' : '#e0f2fe',
              kind: 'spark',
            });
          }

          const screenXRatio = Math.max(0.22, Math.min(0.78, 0.5 + player.x * 0.032));
          this.world.callouts.push({
            id: this.idCounter++,
            text: 'BOOSTER +25%',
            subtext: `+${pts} · Hold ↑ for 1.5×`,
            color: '#38bdf8',
            screenXRatio,
            screenYRatio: 0.56,
            life: 1.15,
            maxLife: 1.15,
          });
        }
      }
    }
    this.world.boosters = this.world.boosters.filter((b) => !b.collected && b.z > -8);
  }

  private updateParticlesAndCallouts(dt: number): void {
    for (const pt of this.world.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      if (pt.kind === 'debris') {
        pt.vy -= 12 * dt;
        if (pt.y < 0.05) {
          pt.y = 0.05;
          pt.vy *= -0.4;
        }
      }
      pt.life -= dt;
    }
    this.world.particles = this.world.particles.filter((p) => p.life > 0);

    for (const c of this.world.callouts) {
      c.life -= dt;
    }
    this.world.callouts = this.world.callouts.filter((c) => c.life > 0);
  }

  private emitHud(): void {
    const timeRemainingSec = Math.max(0, ROAD_CONSTANTS.SURVIVAL_DURATION_SEC - this.survivalElapsed);
    this.onHudUpdate({
      phase: this.world.phase,
      score: Math.floor(this.score),
      bestScore: Math.max(this.bestScore, Math.floor(this.score)),
      speedKmh: Math.round(this.world.player.speed * 3.6),
      distanceKm: Number((this.world.distance / 1000).toFixed(2)),
      coins: this.coinsCollected,
      boostersCollected: this.boostersCollected,
      nearMisses: this.nearMisses,
      combo: this.combo,
      boostCharge: Math.round(this.world.player.boostCharge),
      boosting: this.world.player.boosting,
      scoreMultiplier: this.getActiveScoreMultiplier(),
      timeRemainingSec,
      survivalDurationSec: ROAD_CONSTANTS.SURVIVAL_DURATION_SEC,
      survivedSec: Math.round(this.survivalElapsed),
      difficulty: this.difficulty,
      timeOfDay: this.timeOfDay,
      muted: this.audio.isMuted(),
      isNewBest: this.isNewBest,
      crashReason: this.crashReason,
    });
  }
}
