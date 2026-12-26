import {
  BoosterPickup,
  CoinToken,
  ROAD_CONSTANTS,
  RoadsideProp,
  TimeOfDay,
  TrafficCar,
  WorldSnapshot,
} from './types';

interface ProjectedPoint {
  x: number;
  y: number;
  scale: number;
  depth: number;
}

interface ThemePalette {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  sunColor: string;
  sunGlow: string;
  sunYOffset: number;
  hillFar: string;
  hillNear: string;
  cityColor: string;
  cityWindow: string;
  groundFar: string;
  groundNear: string;
  shoulderFar: string;
  shoulderNear: string;
  asphaltA: string;
  asphaltB: string;
  tireTrack: string;
  laneLine: string;
  edgeLine: string;
  rumbleA: string;
  rumbleB: string;
  railMetal: string;
  railPost: string;
  fogRgb: string;
  fogStart: number;
  ambientLightAlpha: number;
  isDark: boolean;
  headlightStrength: number;
  treePrimary: string;
  treeHighlight: string;
  trunk: string;
}

const THEMES: Record<TimeOfDay, ThemePalette> = {
  sunset: {
    skyTop: '#162038',
    skyMid: '#4c3959',
    skyHorizon: '#e8956a',
    sunColor: '#fff1d1',
    sunGlow: 'rgba(248, 166, 98, 0.45)',
    sunYOffset: 0.04,
    hillFar: '#2f2942',
    hillNear: '#212233',
    cityColor: '#1b1d2b',
    cityWindow: 'rgba(255, 214, 138, 0.55)',
    groundFar: '#25312c',
    groundNear: '#2e4033',
    shoulderFar: '#3d3b43',
    shoulderNear: '#4c4952',
    asphaltA: '#2c303a',
    asphaltB: '#323742',
    tireTrack: 'rgba(12, 14, 18, 0.22)',
    laneLine: 'rgba(248, 246, 238, 0.9)',
    edgeLine: 'rgba(250, 198, 86, 0.92)',
    rumbleA: '#c9433b',
    rumbleB: '#e6e0d4',
    railMetal: '#8b93a1',
    railPost: '#4b5260',
    fogRgb: '216, 138, 108',
    fogStart: 0.52,
    ambientLightAlpha: 0.22,
    isDark: false,
    headlightStrength: 0.45,
    treePrimary: '#1f332c',
    treeHighlight: '#365041',
    trunk: '#3b2c25',
  },
  day: {
    skyTop: '#2f6ea8',
    skyMid: '#6fa9dc',
    skyHorizon: '#dcebf5',
    sunColor: '#ffffff',
    sunGlow: 'rgba(255, 248, 215, 0.45)',
    sunYOffset: -0.14,
    hillFar: '#7d9db8',
    hillNear: '#5e8473',
    cityColor: '#8ba0b4',
    cityWindow: 'rgba(220, 238, 250, 0.35)',
    groundFar: '#5a7e4f',
    groundNear: '#4b7140',
    shoulderFar: '#8e9296',
    shoulderNear: '#7d8287',
    asphaltA: '#3b4048',
    asphaltB: '#444a54',
    tireTrack: 'rgba(18, 20, 26, 0.16)',
    laneLine: 'rgba(255, 255, 255, 0.95)',
    edgeLine: 'rgba(245, 196, 66, 0.95)',
    rumbleA: '#cf3c35',
    rumbleB: '#f1f1ed',
    railMetal: '#c8cfd6',
    railPost: '#68707a',
    fogRgb: '205, 226, 240',
    fogStart: 0.56,
    ambientLightAlpha: 0,
    isDark: false,
    headlightStrength: 0.08,
    treePrimary: '#2c5b37',
    treeHighlight: '#4b8248',
    trunk: '#523b2c',
  },
  night: {
    skyTop: '#060a16',
    skyMid: '#0f182e',
    skyHorizon: '#1d2b45',
    sunColor: '#e2ecff',
    sunGlow: 'rgba(142, 180, 255, 0.28)',
    sunYOffset: -0.12,
    hillFar: '#0b1222',
    hillNear: '#090f1b',
    cityColor: '#0c1220',
    cityWindow: 'rgba(252, 211, 128, 0.72)',
    groundFar: '#0e1718',
    groundNear: '#12201d',
    shoulderFar: '#1f232c',
    shoulderNear: '#272c36',
    asphaltA: '#171b24',
    asphaltB: '#1d222e',
    tireTrack: 'rgba(5, 6, 10, 0.35)',
    laneLine: 'rgba(220, 228, 242, 0.78)',
    edgeLine: 'rgba(245, 186, 64, 0.85)',
    rumbleA: '#8f2924',
    rumbleB: '#9aa2af',
    railMetal: '#4f5a6d',
    railPost: '#29303d',
    fogRgb: '25, 38, 62',
    fogStart: 0.45,
    ambientLightAlpha: 0.45,
    isDark: true,
    headlightStrength: 0.85,
    treePrimary: '#111e1d',
    treeHighlight: '#1b312d',
    trunk: '#1f1815',
  },
};

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function getCurveOffset(z: number, curve: number): number {
  const clampedZ = Math.max(0, z);
  return curve * clampedZ * clampedZ * 0.0021;
}

export class HighwayRenderer {
  private stars: Array<{ x: number; y: number; r: number; a: number }> = [];
  private buildings: Array<{ x: number; w: number; h: number; windows: number }> = [];

  constructor() {
    for (let i = 0; i < 65; i++) {
      this.stars.push({
        x: Math.random(),
        y: Math.random() * 0.3,
        r: 0.7 + Math.random() * 1.4,
        a: 0.3 + Math.random() * 0.7,
      });
    }
    let bx = -0.1;
    while (bx < 1.25) {
      const w = 0.02 + Math.random() * 0.036;
      const h = 0.025 + Math.random() * 0.085;
      this.buildings.push({ x: bx, w, h, windows: Math.floor(2 + Math.random() * 4) });
      bx += w + 0.003 + Math.random() * 0.012;
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    world: WorldSnapshot
  ): void {
    const theme = THEMES[world.timeOfDay];
    const horizonY = height * 0.345;
    const fov = Math.min(width * 0.92, height * 1.15);
    const camX = world.player.x * 0.42;

    // Gentle screen shake on crash or bumper hit
    const shakeMag = world.screenShake;
    const shakeX = shakeMag > 0.01 ? (Math.random() - 0.5) * shakeMag * 18 : 0;
    const shakeY = shakeMag > 0.01 ? (Math.random() - 0.5) * shakeMag * 14 : 0;

    ctx.save();
    ctx.translate(shakeX, shakeY);

    const project = (worldX: number, worldY: number, z: number): ProjectedPoint => {
      const depth = z + ROAD_CONSTANTS.CAMERA_Z_OFFSET;
      const safeDepth = Math.max(0.6, depth);
      const scale = fov / safeDepth;
      const cOff = getCurveOffset(z, world.curve);
      return {
        x: width * 0.5 + (worldX + cOff - camX) * scale,
        y: horizonY + (ROAD_CONSTANTS.CAMERA_HEIGHT - worldY) * scale,
        scale,
        depth: safeDepth,
      };
    };

    // 1. Sky + Sun/Moon + Stars + Parallax Hills/Skyline
    this.drawSky(ctx, width, height, horizonY, world, theme);

    // 2. Ground + Perspective Highway Strips (far -> near)
    this.drawRoad(ctx, width, height, horizonY, world, theme, project);

    // 3. Headlight beams spilled forward onto asphalt (proves car faces forward!)
    if (theme.headlightStrength > 0.05 && !world.player.crashed) {
      this.drawPlayerHeadlightBeams(ctx, world, theme, project);
    }

    // 4. Depth-sorted world drawables (traffic, props, lampposts, coins, gantry)
    type DrawItem = { z: number; draw: () => void };
    const drawList: DrawItem[] = [];

    // Roadside posts & lampposts
    const postPeriod = ROAD_CONSTANTS.POST_PERIOD;
    const firstPost = Math.floor(world.roadOffset / postPeriod) * postPeriod;
    for (let d = firstPost; d < world.roadOffset + ROAD_CONSTANTS.HORIZON_Z; d += postPeriod) {
      const z = d - world.roadOffset;
      if (z < -6 || z > ROAD_CONSTANTS.HORIZON_Z) continue;
      const postIndex = Math.round(d / postPeriod);

      // Periodic overhead highway gantry every 8 posts (128m)
      if (postIndex > 0 && postIndex % 8 === 0 && z > 2) {
        drawList.push({
          z,
          draw: () => this.drawGantry(ctx, z, postIndex, theme, project),
        });
      }

      // Alternating warm streetlights every 2 posts (32m)
      if (postIndex % 2 === 0 && z > 1) {
        drawList.push({
          z,
          draw: () => {
            this.drawLampPost(ctx, -1, z, theme, project);
            this.drawLampPost(ctx, 1, z, theme, project);
          },
        });
      }
    }

    // Roadside trees/props
    for (const prop of world.props) {
      if (prop.z < -6 || prop.z > ROAD_CONSTANTS.HORIZON_Z) continue;
      drawList.push({
        z: prop.z,
        draw: () => this.drawProp(ctx, prop, theme, project),
      });
    }

    // Collectible coins
    for (const coin of world.coins) {
      if (coin.collected || coin.z < -3 || coin.z > ROAD_CONSTANTS.HORIZON_Z - 10) continue;
      drawList.push({
        z: coin.z,
        draw: () => this.drawCoin(ctx, coin, world.elapsed, project),
      });
    }

    // Collectible nitro boosters
    for (const booster of world.boosters) {
      if (booster.collected || booster.z < -3 || booster.z > ROAD_CONSTANTS.HORIZON_Z - 10) continue;
      drawList.push({
        z: booster.z,
        draw: () => this.drawBooster(ctx, booster, world.elapsed, project),
      });
    }

    // Traffic cars (sorted by their center z)
    for (const car of world.traffic) {
      if (car.z < ROAD_CONSTANTS.DESPAWN_Z || car.z > ROAD_CONSTANTS.HORIZON_Z) continue;
      drawList.push({
        z: car.z,
        draw: () => this.drawTrafficCar(ctx, car, world.elapsed, theme, project),
      });
    }

    // Sort far-to-near (largest z first)
    drawList.sort((a, b) => b.z - a.z);

    // Draw distant items first, player at z=0, then items closer than player (z < 0)
    let playerDrawn = false;
    for (const item of drawList) {
      if (!playerDrawn && item.z <= ROAD_CONSTANTS.PLAYER_Z) {
        this.drawPlayerCar(ctx, world, theme, project);
        playerDrawn = true;
      }
      item.draw();
    }
    if (!playerDrawn) {
      this.drawPlayerCar(ctx, world, theme, project);
    }

    // 5. World-space particles (exhaust flames, tire smoke, sparks, debris)
    this.drawParticles(ctx, world, project);

    // 6. Subtle speed lines when boosting or going very fast
    this.drawSpeedLines(ctx, width, height, world);

    // 7. Hit / Boost subtle screen vignette flash
    if (world.hitFlash > 0.01) {
      const grad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        Math.min(width, height) * 0.25,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.72
      );
      grad.addColorStop(0, 'rgba(220, 38, 38, 0)');
      grad.addColorStop(1, `rgba(220, 38, 38, ${world.hitFlash * 0.52})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }

    if (world.boostFlash > 0.01) {
      const grad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.55,
        Math.min(width, height) * 0.28,
        width * 0.5,
        height * 0.55,
        Math.max(width, height) * 0.72
      );
      grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      grad.addColorStop(1, `rgba(56, 189, 248, ${world.boostFlash * 0.2})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }

    // 8. Floating score callouts (NEAR MISS +150, etc.)
    this.drawCallouts(ctx, width, height, world);

    ctx.restore();
  }

  private drawSky(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    horizonY: number,
    world: WorldSnapshot,
    theme: ThemePalette
  ): void {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 8);
    skyGrad.addColorStop(0, theme.skyTop);
    skyGrad.addColorStop(0.58, theme.skyMid);
    skyGrad.addColorStop(1, theme.skyHorizon);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, horizonY + 12);

    // Night stars
    if (theme.isDark) {
      ctx.fillStyle = '#e8f0ff';
      for (const s of this.stars) {
        const twinkle = 0.7 + 0.3 * Math.sin(world.elapsed * 1.9 + s.x * 40);
        ctx.globalAlpha = s.a * twinkle;
        ctx.beginPath();
        ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Sun / Moon shifted softly by curve parallax
    const sunX = width * 0.5 + world.curve * width * 0.08;
    const sunY = horizonY + theme.sunYOffset * height;
    const sunR = Math.min(width, height) * (world.timeOfDay === 'sunset' ? 0.09 : 0.055);

    const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 3.8);
    glow.addColorStop(0, theme.sunGlow);
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR * 3.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = theme.sunColor;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();

    // Distant mountain range parallax
    const parallax = -world.curve * 48 - world.player.x * 2.5;
    ctx.fillStyle = theme.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 4);
    for (let x = -20; x <= width + 40; x += 28) {
      const px = (x - parallax * 0.4) * 0.0042;
      const h =
        Math.sin(px * 2.1) * 26 +
        Math.sin(px * 4.7 + 1.4) * 14 +
        Math.cos(px * 1.1) * 18 +
        34;
      ctx.lineTo(x, horizonY - h);
    }
    ctx.lineTo(width, horizonY + 4);
    ctx.closePath();
    ctx.fill();

    // Distant skyline silhouette on left/right horizons
    ctx.fillStyle = theme.cityColor;
    const cityShift = ((parallax * 0.7) % width) * 0.35;
    for (const b of this.buildings) {
      const bx = b.x * width + cityShift;
      const bw = b.w * width;
      const bh = b.h * height;
      ctx.fillRect(bx, horizonY - bh + 2, bw, bh);
      // Warm window dots in sunset & night
      if (world.timeOfDay !== 'day' && bh > 22) {
        ctx.fillStyle = theme.cityWindow;
        const rows = Math.max(2, Math.floor(bh / 10));
        for (let r = 1; r < rows; r += 2) {
          for (let c = 0; c < b.windows; c++) {
            const wx = bx + 4 + c * ((bw - 8) / b.windows);
            const wy = horizonY - bh + r * 9 + 4;
            if ((r + c + b.windows) % 3 !== 0) {
              ctx.fillRect(wx, wy, 2.2, 2.5);
            }
          }
        }
        ctx.fillStyle = theme.cityColor;
      }
    }

    // Near foothills
    ctx.fillStyle = theme.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 6);
    for (let x = -20; x <= width + 40; x += 24) {
      const px = (x - parallax * 0.85) * 0.0065;
      const h = Math.sin(px * 1.9 + 2) * 15 + Math.cos(px * 3.8) * 9 + 14;
      ctx.lineTo(x, horizonY - h);
    }
    ctx.lineTo(width, horizonY + 6);
    ctx.closePath();
    ctx.fill();
  }

  private drawRoad(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    horizonY: number,
    world: WorldSnapshot,
    theme: ThemePalette,
    project: (x: number, y: number, z: number) => ProjectedPoint
  ): void {
    // Base ground gradient
    const groundGrad = ctx.createLinearGradient(0, horizonY, 0, height);
    groundGrad.addColorStop(0, theme.groundFar);
    groundGrad.addColorStop(1, theme.groundNear);
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, horizonY, width, height - horizonY);

    const halfRoad = ROAD_CONSTANTS.HALF_ROAD_WIDTH;
    const shoulderW = ROAD_CONSTANTS.SHOULDER_WIDTH;
    const laneW = ROAD_CONSTANTS.LANE_WIDTH;

    // Non-uniform z slices: dense near camera, coarser near horizon
    const slices: number[] = [];
    let zCursor = -4;
    while (zCursor < ROAD_CONSTANTS.HORIZON_Z) {
      slices.push(zCursor);
      const step = zCursor < 18 ? 1.8 : zCursor < 50 ? 3.2 : zCursor < 110 ? 5.6 : 9.0;
      zCursor += step;
    }
    slices.push(ROAD_CONSTANTS.HORIZON_Z);

    const roadOffset = world.roadOffset;
    const dashPeriod = ROAD_CONSTANTS.DASH_PERIOD;
    const dashLen = ROAD_CONSTANTS.DASH_LENGTH;

    // Draw far -> near
    for (let i = slices.length - 2; i >= 0; i--) {
      const z0 = slices[i]; // closer
      const z1 = slices[i + 1]; // farther

      const p0L = project(-halfRoad, 0, z0);
      const p0R = project(halfRoad, 0, z0);
      const p1L = project(-halfRoad, 0, z1);
      const p1R = project(halfRoad, 0, z1);

      const s0L = project(-(halfRoad + shoulderW), 0, z0);
      const s0R = project(halfRoad + shoulderW, 0, z0);
      const s1L = project(-(halfRoad + shoulderW), 0, z1);
      const s1R = project(halfRoad + shoulderW, 0, z1);

      const worldDistMid = (z0 + z1) * 0.5 + roadOffset;
      const bandAlt = Math.floor(worldDistMid / 6) % 2 === 0;
      const fogT = Math.max(
        0,
        Math.min(1, ((z1 / ROAD_CONSTANTS.HORIZON_Z) - theme.fogStart) / (1 - theme.fogStart))
      );

      // Shoulders
      ctx.fillStyle = bandAlt ? theme.shoulderNear : theme.shoulderFar;
      ctx.beginPath();
      ctx.moveTo(s0L.x, s0L.y);
      ctx.lineTo(s1L.x, s1L.y);
      ctx.lineTo(s1R.x, s1R.y);
      ctx.lineTo(s0R.x, s0R.y);
      ctx.closePath();
      ctx.fill();

      // Asphalt surface
      ctx.fillStyle = bandAlt ? theme.asphaltA : theme.asphaltB;
      ctx.beginPath();
      ctx.moveTo(p0L.x, p0L.y);
      ctx.lineTo(p1L.x, p1L.y);
      ctx.lineTo(p1R.x, p1R.y);
      ctx.lineTo(p0R.x, p0R.y);
      ctx.closePath();
      ctx.fill();

      // Subtle dark tire wear tracks in each of the 3 lanes
      ctx.fillStyle = theme.tireTrack;
      for (const laneCenter of [-laneW, 0, laneW]) {
        for (const offset of [-0.72, 0.72]) {
          const halfT = 0.34;
          const t0L = project(laneCenter + offset - halfT, 0, z0);
          const t0R = project(laneCenter + offset + halfT, 0, z0);
          const t1L = project(laneCenter + offset - halfT, 0, z1);
          const t1R = project(laneCenter + offset + halfT, 0, z1);
          ctx.beginPath();
          ctx.moveTo(t0L.x, t0L.y);
          ctx.lineTo(t1L.x, t1L.y);
          ctx.lineTo(t1R.x, t1R.y);
          ctx.lineTo(t0R.x, t0R.y);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Alternating rumble curbs at outer road boundary
      const rumbleAlt = Math.floor(worldDistMid / 4.2) % 2 === 0;
      ctx.fillStyle = rumbleAlt ? theme.rumbleA : theme.rumbleB;
      const rw = 0.38;
      // Left rumble
      this.drawRoadQuad(ctx, project, -halfRoad - rw, -halfRoad, z0, z1);
      // Right rumble
      this.drawRoadQuad(ctx, project, halfRoad, halfRoad + rw, z0, z1);

      // Solid amber inner edge lines
      ctx.fillStyle = theme.edgeLine;
      this.drawRoadQuad(ctx, project, -halfRoad + 0.08, -halfRoad + 0.28, z0, z1);
      this.drawRoadQuad(ctx, project, halfRoad - 0.28, halfRoad - 0.08, z0, z1);

      // Dashed white lane dividers between lanes (-laneW/2 and +laneW/2)
      const dashPhase = ((worldDistMid % dashPeriod) + dashPeriod) % dashPeriod;
      if (dashPhase < dashLen) {
        ctx.fillStyle = theme.laneLine;
        const dw = 0.1;
        this.drawRoadQuad(ctx, project, -laneW * 0.5 - dw, -laneW * 0.5 + dw, z0, z1);
        this.drawRoadQuad(ctx, project, laneW * 0.5 - dw, laneW * 0.5 + dw, z0, z1);
      }

      // Horizontal steel W-beam rail along outer shoulder
      const railX = halfRoad + shoulderW + 0.15;
      ctx.fillStyle = theme.railMetal;
      for (const side of [-1, 1]) {
        const r0b = project(side * railX, 0.44, z0);
        const r0t = project(side * railX, 0.74, z0);
        const r1t = project(side * railX, 0.74, z1);
        const r1b = project(side * railX, 0.44, z1);
        ctx.beginPath();
        ctx.moveTo(r0b.x, r0b.y);
        ctx.lineTo(r0t.x, r0t.y);
        ctx.lineTo(r1t.x, r1t.y);
        ctx.lineTo(r1b.x, r1b.y);
        ctx.closePath();
        ctx.fill();
      }

      // Horizon atmospheric fog wash over each strip
      if (fogT > 0.01) {
        ctx.fillStyle = `rgba(${theme.fogRgb}, ${fogT * 0.85})`;
        ctx.fillRect(0, Math.min(p1L.y, p1R.y) - 1, width, Math.max(p0L.y, p0R.y) - Math.min(p1L.y, p1R.y) + 2);
      }
    }

    // World-space guardrail posts (zero slice flickering!)
    const railX = halfRoad + shoulderW + 0.15;
    const postSpacing = 8;
    const firstRailPost = Math.floor(roadOffset / postSpacing) * postSpacing;
    ctx.strokeStyle = theme.railPost;
    for (let d = firstRailPost + postSpacing * 24; d >= firstRailPost; d -= postSpacing) {
      const z = d - roadOffset;
      if (z < -4 || z > ROAD_CONSTANTS.HORIZON_Z * 0.88) continue;
      for (const side of [-1, 1]) {
        const bot = project(side * railX, 0, z);
        const top = project(side * railX, 0.78, z);
        ctx.lineWidth = Math.max(1, bot.scale * 0.13);
        ctx.beginPath();
        ctx.moveTo(bot.x, bot.y);
        ctx.lineTo(top.x, top.y);
        ctx.stroke();
      }
    }

    // Soft atmospheric band right on the horizon seam
    const seamGrad = ctx.createLinearGradient(0, horizonY - 12, 0, horizonY + 34);
    seamGrad.addColorStop(0, `rgba(${theme.fogRgb}, 0)`);
    seamGrad.addColorStop(0.35, `rgba(${theme.fogRgb}, 0.58)`);
    seamGrad.addColorStop(1, `rgba(${theme.fogRgb}, 0)`);
    ctx.fillStyle = seamGrad;
    ctx.fillRect(0, horizonY - 12, width, 46);
  }

  private drawRoadQuad(
    ctx: CanvasRenderingContext2D,
    project: (x: number, y: number, z: number) => ProjectedPoint,
    xL: number,
    xR: number,
    z0: number,
    z1: number
  ): void {
    const a = project(xL, 0, z0);
    const b = project(xL, 0, z1);
    const c = project(xR, 0, z1);
    const d = project(xR, 0, z0);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fill();
  }

  private drawPlayerHeadlightBeams(
    ctx: CanvasRenderingContext2D,
    world: WorldSnapshot,
    theme: ThemePalette,
    project: (x: number, y: number, z: number) => ProjectedPoint
  ): void {
    const px = world.player.x;
    const zNear = ROAD_CONSTANTS.PLAYER_Z + 1.8;
    const zFar = ROAD_CONSTANTS.PLAYER_Z + 38;
    const strength = theme.headlightStrength;

    for (const side of [-0.62, 0.62]) {
      const nL = project(px + side - 0.25, 0.02, zNear);
      const nR = project(px + side + 0.25, 0.02, zNear);
      const fL = project(px + side - 1.9, 0.02, zFar);
      const fR = project(px + side + 1.9, 0.02, zFar);

      const grad = ctx.createLinearGradient(0, nL.y, 0, fL.y);
      grad.addColorStop(0, `rgba(255, 248, 210, ${strength * 0.42})`);
      grad.addColorStop(0.55, `rgba(255, 242, 195, ${strength * 0.16})`);
      grad.addColorStop(1, 'rgba(255, 242, 195, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(nL.x, nL.y);
      ctx.lineTo(fL.x, fL.y);
      ctx.lineTo(fR.x, fR.y);
      ctx.lineTo(nR.x, nR.y);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawLampPost(
    ctx: CanvasRenderingContext2D,
    side: -1 | 1,
    z: number,
    theme: ThemePalette,
    project: (x: number, y: number, z: number) => ProjectedPoint
  ): void {
    const baseEdge = side * (ROAD_CONSTANTS.HALF_ROAD_WIDTH + ROAD_CONSTANTS.SHOULDER_WIDTH + 0.55);
    const base = project(baseEdge, 0, z);
    const top = project(baseEdge, 7.6, z);
    const arm = project(baseEdge - side * 2.1, 7.9, z);
    const fogAlpha = Math.max(0.18, 1 - z / ROAD_CONSTANTS.HORIZON_Z);

    ctx.save();
    ctx.globalAlpha = fogAlpha;

    // Pole
    ctx.strokeStyle = theme.isDark ? '#3a4559' : '#57606e';
    ctx.lineWidth = Math.max(1.2, base.scale * 0.18);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(top.x, top.y);
    ctx.lineTo(arm.x, arm.y);
    ctx.stroke();

    // Warm light cone at sunset/night
    if (theme.headlightStrength > 0.2) {
      const lampR = Math.max(3, base.scale * 0.55);
      const glow = ctx.createRadialGradient(arm.x, arm.y, 0.5, arm.x, arm.y, lampR * 3.8);
      glow.addColorStop(0, `rgba(255, 228, 165, ${theme.headlightStrength * 0.9})`);
      glow.addColorStop(0.35, `rgba(255, 198, 115, ${theme.headlightStrength * 0.26})`);
      glow.addColorStop(1, 'rgba(255, 198, 115, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(arm.x, arm.y, lampR * 3.8, 0, Math.PI * 2);
      ctx.fill();

      // Ground light pool
      const pool = project(baseEdge - side * 2.4, 0.02, z);
      const poolRx = Math.max(4, pool.scale * 2.8);
      const poolRy = poolRx * 0.28;
      ctx.fillStyle = `rgba(255, 214, 140, ${theme.headlightStrength * 0.13})`;
      ctx.beginPath();
      ctx.ellipse(pool.x, pool.y, poolRx, poolRy, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bulb housing
    ctx.fillStyle = '#fff6dc';
    ctx.beginPath();
    ctx.arc(arm.x, arm.y, Math.max(1.2, base.scale * 0.18), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawGantry(
    ctx: CanvasRenderingContext2D,
    z: number,
    index: number,
    theme: ThemePalette,
    project: (x: number, y: number, z: number) => ProjectedPoint
  ): void {
    const halfSpan = ROAD_CONSTANTS.HALF_ROAD_WIDTH + ROAD_CONSTANTS.SHOULDER_WIDTH + 0.9;
    const fogAlpha = Math.max(0.15, 1 - z / (ROAD_CONSTANTS.HORIZON_Z * 0.96));
    const lBot = project(-halfSpan, 0, z);
    const lTop = project(-halfSpan, 6.9, z);
    const rBot = project(halfSpan, 0, z);
    const rTop = project(halfSpan, 6.9, z);

    ctx.save();
    ctx.globalAlpha = fogAlpha;

    // Steel truss legs & beam
    ctx.strokeStyle = theme.isDark ? '#323d52' : '#64707d';
    ctx.lineWidth = Math.max(1.5, lBot.scale * 0.28);
    ctx.beginPath();
    ctx.moveTo(lBot.x, lBot.y);
    ctx.lineTo(lTop.x, lTop.y);
    ctx.lineTo(rTop.x, rTop.y);
    ctx.lineTo(rBot.x, rBot.y);
    ctx.stroke();

    // Interstate green sign board
    const signTop = project(0, 8.2, z);
    const signBot = project(0, 6.2, z);
    const sW = (rTop.x - lTop.x) * 0.68;
    const sH = Math.max(6, signBot.y - signTop.y);
    const sX = signTop.x - sW * 0.5;
    const sY = signTop.y;

    roundRectPath(ctx, sX, sY, sW, sH, Math.max(2, sH * 0.14));
    ctx.fillStyle = theme.isDark ? '#0e3c2f' : '#136143';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = Math.max(0.8, sH * 0.055);
    ctx.stroke();

    if (sH > 14) {
      const labels = ['BAY EXPRESSWAY', 'COASTAL HWY 101', 'DOWNTOWN  EXIT 4', 'HARBOR  2.4 KM'];
      const label = labels[(Math.floor(index / 8) % labels.length + labels.length) % labels.length];
      ctx.fillStyle = '#f8fafc';
      ctx.font = `700 ${Math.max(8, Math.floor(sH * 0.42))}px "Outfit", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, sX + sW * 0.5, sY + sH * 0.52);
    }

    ctx.restore();
  }

  private drawProp(
    ctx: CanvasRenderingContext2D,
    prop: RoadsideProp,
    theme: ThemePalette,
    project: (x: number, y: number, z: number) => ProjectedPoint
  ): void {
    const worldX = prop.side * (ROAD_CONSTANTS.HALF_ROAD_WIDTH + ROAD_CONSTANTS.SHOULDER_WIDTH + prop.offsetX);
    const base = project(worldX, 0, prop.z);
    const s = base.scale * prop.scale;
    if (s < 1.5) return;

    const fogAlpha = Math.max(0.08, Math.min(1, 1 - Math.pow(prop.z / ROAD_CONSTANTS.HORIZON_Z, 2.2)));
    ctx.save();
    ctx.globalAlpha = fogAlpha;

    // Grounded contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(base.x, base.y + 1, s * 1.4, s * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();

    if (prop.kind === 'tree_pine') {
      // Trunk
      ctx.fillStyle = theme.trunk;
      ctx.fillRect(base.x - s * 0.22, base.y - s * 1.7, s * 0.44, s * 1.7);
      // 3 crisp layered pine tiers
      const tiers = [
        { y: -1.4, w: 1.85, h: 2.3 },
        { y: -2.9, w: 1.48, h: 2.1 },
        { y: -4.2, w: 1.05, h: 1.85 },
      ];
      for (const tier of tiers) {
        ctx.fillStyle = theme.treePrimary;
        ctx.beginPath();
        ctx.moveTo(base.x - s * tier.w, base.y + s * tier.y);
        ctx.lineTo(base.x, base.y + s * (tier.y - tier.h));
        ctx.lineTo(base.x + s * tier.w, base.y + s * tier.y);
        ctx.closePath();
        ctx.fill();

        // Warm sunlit edge highlight
        ctx.fillStyle = theme.treeHighlight;
        ctx.beginPath();
        ctx.moveTo(base.x, base.y + s * tier.y);
        ctx.lineTo(base.x, base.y + s * (tier.y - tier.h));
        ctx.lineTo(base.x + s * tier.w * 0.72, base.y + s * tier.y);
        ctx.closePath();
        ctx.fill();
      }
    } else if (prop.kind === 'tree_broad') {
      ctx.fillStyle = theme.trunk;
      ctx.fillRect(base.x - s * 0.2, base.y - s * 2.4, s * 0.4, s * 2.4);
      ctx.fillStyle = theme.treePrimary;
      ctx.beginPath();
      ctx.arc(base.x - s * 0.5, base.y - s * 2.9, s * 1.25, 0, Math.PI * 2);
      ctx.arc(base.x + s * 0.55, base.y - s * 2.7, s * 1.15, 0, Math.PI * 2);
      ctx.arc(base.x, base.y - s * 3.6, s * 1.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = theme.treeHighlight;
      ctx.beginPath();
      ctx.arc(base.x + s * 0.35, base.y - s * 3.7, s * 0.85, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.kind === 'bush') {
      ctx.fillStyle = theme.treePrimary;
      ctx.beginPath();
      ctx.arc(base.x - s * 0.45, base.y - s * 0.45, s * 0.65, 0, Math.PI * 2);
      ctx.arc(base.x + s * 0.45, base.y - s * 0.4, s * 0.55, 0, Math.PI * 2);
      ctx.arc(base.x, base.y - s * 0.68, s * 0.7, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.kind === 'sign_board') {
      ctx.fillStyle = theme.railPost;
      ctx.fillRect(base.x - s * 0.1, base.y - s * 2.5, s * 0.2, s * 2.5);
      roundRectPath(ctx, base.x - s * 0.9, base.y - s * 3.5, s * 1.8, s * 1.15, s * 0.12);
      ctx.fillStyle = prop.colorSeed > 0.5 ? '#eab308' : '#15803d';
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = Math.max(0.8, s * 0.08);
      ctx.stroke();
    } else if (prop.kind === 'building') {
      const bw = s * (3.6 + prop.colorSeed * 2.2);
      const bh = s * (6.2 + (1 - prop.colorSeed) * 6.5);
      ctx.fillStyle = theme.isDark ? '#141c2c' : '#2d3544';
      ctx.fillRect(base.x - bw * 0.5, base.y - bh, bw, bh);
      // Warm side windows
      ctx.fillStyle = theme.cityWindow;
      const cols = 3;
      const rows = Math.min(6, Math.floor(bh / (s * 1.4)));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if ((r + c + Math.round(prop.colorSeed * 10)) % 2 === 0) {
            ctx.fillRect(
              base.x - bw * 0.36 + c * (bw * 0.28),
              base.y - bh + s * 0.8 + r * (s * 1.3),
              bw * 0.14,
              s * 0.6
            );
          }
        }
      }
    }

    ctx.restore();
  }

  private drawCoin(
    ctx: CanvasRenderingContext2D,
    coin: CoinToken,
    elapsed: number,
    project: (x: number, y: number, z: number) => ProjectedPoint
  ): void {
    const bob = Math.sin(elapsed * 4.2 + coin.phase) * 0.14;
    const base = project(coin.x, 0, coin.z);
    const center = project(coin.x, 0.85 + bob, coin.z);
    const r = Math.max(3, base.scale * 0.42);
    const spinScale = Math.max(0.25, Math.abs(Math.cos(elapsed * 3.8 + coin.phase)));

    ctx.save();
    // Subtle ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(base.x, base.y, r * 0.9, r * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft halo
    const glow = ctx.createRadialGradient(center.x, center.y, r * 0.2, center.x, center.y, r * 1.7);
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.42)');
    glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(center.x, center.y, r * 1.7, 0, Math.PI * 2);
    ctx.fill();

    // Coin disk
    ctx.translate(center.x, center.y);
    ctx.scale(spinScale, 1);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = Math.max(1, r * 0.16);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  private drawBooster(
    ctx: CanvasRenderingContext2D,
    booster: BoosterPickup,
    elapsed: number,
    project: (x: number, y: number, z: number) => ProjectedPoint
  ): void {
    const bob = Math.sin(elapsed * 5.0 + booster.phase) * 0.18;
    const base = project(booster.x, 0, booster.z);
    const center = project(booster.x, 1.05 + bob, booster.z);
    const r = Math.max(4, base.scale * 0.62);
    const pulse = 0.92 + Math.sin(elapsed * 7 + booster.phase) * 0.08;

    ctx.save();
    // Ground contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(base.x, base.y, r * 0.95, r * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bright cyan/sky energy halo so boosters stand out unmistakably from gold coins
    const glow = ctx.createRadialGradient(center.x, center.y, r * 0.2, center.x, center.y, r * 2.1 * pulse);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.65)');
    glow.addColorStop(0.5, 'rgba(14, 165, 233, 0.24)');
    glow.addColorStop(1, 'rgba(14, 165, 233, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(center.x, center.y, r * 2.1 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Sleek diamond badge body
    ctx.translate(center.x, center.y);
    ctx.scale(pulse, pulse);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.86, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.86, 0);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, -r, 0, r);
    grad.addColorStop(0, '#7dd3fc');
    grad.addColorStop(0.45, '#0ea5e9');
    grad.addColorStop(1, '#0369a1');
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = Math.max(1.2, r * 0.12);
    ctx.stroke();

    // Crisp inner lightning bolt symbol
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(r * 0.08, -r * 0.56);
    ctx.lineTo(-r * 0.34, r * 0.05);
    ctx.lineTo(-r * 0.02, r * 0.05);
    ctx.lineTo(-r * 0.12, r * 0.58);
    ctx.lineTo(r * 0.36, -r * 0.08);
    ctx.lineTo(r * 0.04, -r * 0.08);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  /**
   * Draws a traffic car FROM BEHIND (rear facing camera, nose pointing FORWARD into horizon)
   * matching the player's direction of travel so vehicles never look backwards.
   */
  private drawTrafficCar(
    ctx: CanvasRenderingContext2D,
    car: TrafficCar,
    elapsed: number,
    theme: ThemePalette,
    project: (x: number, y: number, z: number) => ProjectedPoint
  ): void {
    const p = project(car.x, 0, car.z);
    const w = car.width * p.scale;
    const h = car.height * p.scale;
    if (w < 4) return;

    const fogT = Math.max(0, Math.min(1, (car.z - ROAD_CONSTANTS.HORIZON_Z * 0.58) / (ROAD_CONSTANTS.HORIZON_Z * 0.42)));

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(car.laneRoll);
    ctx.globalAlpha = Math.max(0.25, 1 - fogT * 0.72);

    // 1. Contact shadow beneath car
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, Math.max(1, h * 0.02), w * 0.56, Math.max(2, h * 0.12), 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Rear tires firmly touching asphalt
    const tireW = w * 0.2;
    const tireH = h * (car.kind === 'truck' ? 0.22 : 0.34);
    ctx.fillStyle = '#0c0f14';
    roundRectPath(ctx, -w * 0.47, -tireH, tireW, tireH, Math.max(1, tireW * 0.2));
    ctx.fill();
    roundRectPath(ctx, w * 0.47 - tireW, -tireH, tireW, tireH, Math.max(1, tireW * 0.2));
    ctx.fill();

    const bodyBottom = -tireH * 0.32;
    const blinkOn = car.blinkTimer > 0 && Math.floor(elapsed * 8) % 2 === 0;

    if (car.kind === 'truck') {
      // Commercial cargo box truck rear view
      const boxH = h * 0.78;
      const boxY = bodyBottom - h * 0.16 - boxH;

      // Chassis skirt
      roundRectPath(ctx, -w * 0.48, bodyBottom - h * 0.2, w * 0.96, h * 0.18, w * 0.04);
      ctx.fillStyle = '#252a34';
      ctx.fill();

      // DOT reflective red/white underride bumper bar
      const barY = bodyBottom - h * 0.09;
      const segs = 6;
      const barW = w * 0.88;
      for (let i = 0; i < segs; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#f1f5f9';
        ctx.fillRect(-barW * 0.5 + (barW / segs) * i, barY, barW / segs, Math.max(2, h * 0.04));
      }

      // Cargo box
      const grad = ctx.createLinearGradient(-w * 0.5, boxY, w * 0.5, boxY);
      grad.addColorStop(0, car.palette.bodyDark);
      grad.addColorStop(0.5, car.palette.body);
      grad.addColorStop(1, car.palette.bodyDark);
      roundRectPath(ctx, -w * 0.49, boxY, w * 0.98, boxH, w * 0.03);
      ctx.fillStyle = grad;
      ctx.fill();

      // Roll-up rear door panel lines
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.26)';
      ctx.lineWidth = Math.max(0.7, w * 0.015);
      roundRectPath(ctx, -w * 0.42, boxY + boxH * 0.08, w * 0.84, boxH * 0.84, w * 0.02);
      ctx.stroke();
      for (let i = 1; i <= 5; i++) {
        const ly = boxY + boxH * (0.08 + (0.84 / 6) * i);
        ctx.beginPath();
        ctx.moveTo(-w * 0.42, ly);
        ctx.lineTo(w * 0.42, ly);
        ctx.stroke();
      }

      // Top red clearance marker lights
      ctx.fillStyle = '#ef4444';
      for (const mx of [-w * 0.4, 0, w * 0.4]) {
        ctx.beginPath();
        ctx.arc(mx, boxY + boxH * 0.04, Math.max(1.2, w * 0.025), 0, Math.PI * 2);
        ctx.fill();
      }

      // Tail lights
      this.drawTailLights(ctx, -w * 0.42, bodyBottom - h * 0.16, w * 0.14, h * 0.06, car.braking, blinkOn && car.blinkDir === -1, false, theme.isDark);
      this.drawTailLights(ctx, w * 0.28, bodyBottom - h * 0.16, w * 0.14, h * 0.06, car.braking, blinkOn && car.blinkDir === 1, false, theme.isDark);
    } else if (car.kind === 'van') {
      const bodyH = h * 0.86;
      const bodyTop = bodyBottom - bodyH;

      const grad = ctx.createLinearGradient(-w * 0.5, bodyTop, w * 0.5, bodyBottom);
      grad.addColorStop(0, car.palette.bodyHighlight);
      grad.addColorStop(0.55, car.palette.body);
      grad.addColorStop(1, car.palette.bodyDark);
      roundRectPath(ctx, -w * 0.48, bodyTop, w * 0.96, bodyH, w * 0.1);
      ctx.fillStyle = grad;
      ctx.fill();

      // Rear twin split doors seam
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.lineWidth = Math.max(0.8, w * 0.014);
      ctx.beginPath();
      ctx.moveTo(0, bodyTop + bodyH * 0.08);
      ctx.lineTo(0, bodyBottom - bodyH * 0.14);
      ctx.stroke();

      // Split rear dark tinted windows
      ctx.fillStyle = '#182436';
      roundRectPath(ctx, -w * 0.4, bodyTop + bodyH * 0.11, w * 0.36, bodyH * 0.28, w * 0.03);
      ctx.fill();
      roundRectPath(ctx, w * 0.04, bodyTop + bodyH * 0.11, w * 0.36, bodyH * 0.28, w * 0.03);
      ctx.fill();

      // Side mirrors
      ctx.fillStyle = car.palette.bodyDark;
      ctx.fillRect(-w * 0.55, bodyTop + bodyH * 0.3, w * 0.09, bodyH * 0.12);
      ctx.fillRect(w * 0.46, bodyTop + bodyH * 0.3, w * 0.09, bodyH * 0.12);

      // Rear bumper
      roundRectPath(ctx, -w * 0.5, bodyBottom - bodyH * 0.14, w, bodyH * 0.14, w * 0.04);
      ctx.fillStyle = '#1e2430';
      ctx.fill();

      // Vertical tail lights
      this.drawTailLights(ctx, -w * 0.44, bodyTop + bodyH * 0.45, w * 0.08, bodyH * 0.32, car.braking, blinkOn && car.blinkDir === -1, false, theme.isDark);
      this.drawTailLights(ctx, w * 0.36, bodyTop + bodyH * 0.45, w * 0.08, bodyH * 0.32, car.braking, blinkOn && car.blinkDir === 1, false, theme.isDark);
    } else {
      // Sedan / Hatchback / Taxi / SUV — sculpted rear view
      const isSuv = car.kind === 'suv';
      const isHatch = car.kind === 'hatchback';
      const lowerH = h * (isSuv ? 0.54 : 0.48);
      const cabinH = h * (isSuv ? 0.42 : isHatch ? 0.44 : 0.39);
      const lowerTop = bodyBottom - lowerH;
      const cabinTop = lowerTop - cabinH * 0.88;
      const cabinW = w * (isSuv ? 0.84 : isHatch ? 0.8 : 0.74);

      // Side mirrors sticking outward
      ctx.fillStyle = car.palette.bodyDark;
      roundRectPath(ctx, -w * 0.53, lowerTop + lowerH * 0.02, w * 0.11, lowerH * 0.18, w * 0.03);
      ctx.fill();
      roundRectPath(ctx, w * 0.42, lowerTop + lowerH * 0.02, w * 0.11, lowerH * 0.18, w * 0.03);
      ctx.fill();

      // Upper cabin trapezoid (slopes slightly inward from waist to roof)
      ctx.beginPath();
      ctx.moveTo(-w * 0.46, lowerTop + h * 0.04);
      ctx.lineTo(-cabinW * 0.5, cabinTop);
      ctx.lineTo(cabinW * 0.5, cabinTop);
      ctx.lineTo(w * 0.46, lowerTop + h * 0.04);
      ctx.closePath();
      ctx.fillStyle = car.palette.body;
      ctx.fill();

      // Roof cap highlight
      roundRectPath(ctx, -cabinW * 0.48, cabinTop - h * 0.01, cabinW * 0.96, h * 0.08, w * 0.04);
      ctx.fillStyle = car.palette.roof;
      ctx.fill();

      // Rear roof rails for SUV
      if (isSuv) {
        ctx.fillStyle = '#334155';
        ctx.fillRect(-cabinW * 0.42, cabinTop - h * 0.04, w * 0.04, h * 0.045);
        ctx.fillRect(cabinW * 0.38, cabinTop - h * 0.04, w * 0.04, h * 0.045);
      }

      // Taxi roof sign
      if (car.kind === 'taxi') {
        const tw = w * 0.34;
        const th = Math.max(4, h * 0.12);
        roundRectPath(ctx, -tw * 0.5, cabinTop - th * 0.9, tw, th, th * 0.25);
        ctx.fillStyle = '#fef08a';
        ctx.fill();
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = Math.max(0.7, w * 0.012);
        ctx.stroke();
      }

      // Reflective rear windshield glass
      const gTop = cabinTop + h * 0.07;
      const gBot = lowerTop + h * 0.02;
      ctx.beginPath();
      ctx.moveTo(-w * 0.39, gBot);
      ctx.lineTo(-cabinW * 0.43, gTop);
      ctx.lineTo(cabinW * 0.43, gTop);
      ctx.lineTo(w * 0.39, gBot);
      ctx.closePath();
      const glassGrad = ctx.createLinearGradient(0, gTop, 0, gBot);
      glassGrad.addColorStop(0, theme.isDark ? '#1e293b' : '#4a607a');
      glassGrad.addColorStop(0.55, '#182230');
      glassGrad.addColorStop(1, '#0b111c');
      ctx.fillStyle = glassGrad;
      ctx.fill();

      // Subtle diagonal sky reflection on rear window
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath();
      ctx.moveTo(-w * 0.28, gTop);
      ctx.lineTo(-w * 0.06, gTop);
      ctx.lineTo(-w * 0.24, gBot);
      ctx.lineTo(-w * 0.42, gBot);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Lower body trunk / rear fascia
      const bodyGrad = ctx.createLinearGradient(0, lowerTop, 0, bodyBottom);
      bodyGrad.addColorStop(0, car.palette.bodyHighlight);
      bodyGrad.addColorStop(0.45, car.palette.body);
      bodyGrad.addColorStop(1, car.palette.bodyDark);
      roundRectPath(ctx, -w * 0.49, lowerTop, w * 0.98, lowerH, w * 0.08);
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      // Rear bumper lower valence
      roundRectPath(ctx, -w * 0.49, bodyBottom - lowerH * 0.28, w * 0.98, lowerH * 0.28, w * 0.05);
      ctx.fillStyle = car.palette.trim;
      ctx.fill();

      // Center license plate
      if (w > 18) {
        const pw = w * 0.24;
        const ph = lowerH * 0.2;
        roundRectPath(ctx, -pw * 0.5, lowerTop + lowerH * 0.36, pw, ph, Math.max(1, ph * 0.16));
        ctx.fillStyle = car.palette.plate;
        ctx.fill();
        ctx.fillStyle = '#475569';
        ctx.fillRect(-pw * 0.34, lowerTop + lowerH * 0.44, pw * 0.68, Math.max(1, ph * 0.22));
      }

      // Tail lights & brake glow
      const tlW = w * 0.23;
      const tlH = lowerH * 0.22;
      const tlY = lowerTop + lowerH * 0.16;
      this.drawTailLights(ctx, -w * 0.46, tlY, tlW, tlH, car.braking, blinkOn && car.blinkDir === -1, false, theme.isDark);
      this.drawTailLights(ctx, w * 0.46 - tlW, tlY, tlW, tlH, car.braking, blinkOn && car.blinkDir === 1, false, theme.isDark);

      // Center high-mounted third brake strip on glass
      if (car.braking) {
        ctx.fillStyle = '#ff3b30';
        ctx.fillRect(-w * 0.14, gTop + 1, w * 0.28, Math.max(1.5, h * 0.025));
      }
    }

    // Distance atmospheric mist overlay on distant cars
    if (fogT > 0.08) {
      ctx.fillStyle = `rgba(${theme.fogRgb}, ${fogT * 0.52})`;
      roundRectPath(ctx, -w * 0.5, -h, w, h, w * 0.08);
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * Draws the player's sleek sports coupe FROM BEHIND — unmistakably facing FORWARD
   * away from the camera toward the highway vanishing point!
   */
  private drawPlayerCar(
    ctx: CanvasRenderingContext2D,
    world: WorldSnapshot,
    theme: ThemePalette,
    project: (x: number, y: number, z: number) => ProjectedPoint
  ): void {
    const player = world.player;
    const p = project(player.x, 0, ROAD_CONSTANTS.PLAYER_Z);
    const w = ROAD_CONSTANTS.PLAYER_WIDTH * p.scale;
    const h = ROAD_CONSTANTS.PLAYER_HEIGHT * p.scale;
    const blinkOn = player.blinkTimer > 0 && Math.floor(world.elapsed * 10) % 2 === 0;

    ctx.save();
    ctx.translate(p.x, p.y);
    // Natural body roll & subtle crash spin
    ctx.rotate(player.roll + player.crashSpin);

    // 1. Soft ambient-occlusion shadow directly beneath chassis
    const shadowGrad = ctx.createRadialGradient(0, h * 0.02, w * 0.1, 0, h * 0.02, w * 0.62);
    shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
    shadowGrad.addColorStop(0.7, 'rgba(0, 0, 0, 0.28)');
    shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.ellipse(0, h * 0.02, w * 0.6, h * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Wide performance rear tires
    const tireW = w * 0.22;
    const tireH = h * 0.36;
    ctx.fillStyle = '#090c11';
    roundRectPath(ctx, -w * 0.49, -tireH, tireW, tireH, tireW * 0.22);
    ctx.fill();
    roundRectPath(ctx, w * 0.49 - tireW, -tireH, tireW, tireH, tireW * 0.22);
    ctx.fill();

    // Subtle tire tread texture
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let i = 1; i <= 3; i++) {
      ctx.fillRect(-w * 0.49 + tireW * 0.2, -tireH + (tireH / 4) * i, tireW * 0.6, 1.5);
      ctx.fillRect(w * 0.49 - tireW + tireW * 0.2, -tireH + (tireH / 4) * i, tireW * 0.6, 1.5);
    }

    const bodyBottom = -tireH * 0.28;
    const lowerH = h * 0.5;
    const lowerTop = bodyBottom - lowerH;
    const cabinH = h * 0.38;
    const cabinTop = lowerTop - cabinH * 0.85;
    const cabinW = w * 0.68;

    // 3. Side mirrors (aerodynamic)
    ctx.fillStyle = '#b91c1c';
    roundRectPath(ctx, -w * 0.55, lowerTop - h * 0.05, w * 0.12, h * 0.11, w * 0.03);
    ctx.fill();
    roundRectPath(ctx, w * 0.43, lowerTop - h * 0.05, w * 0.12, h * 0.11, w * 0.03);
    ctx.fill();

    // 4. Tapered sporty greenhouse cabin
    ctx.beginPath();
    ctx.moveTo(-w * 0.44, lowerTop + h * 0.06);
    ctx.lineTo(-cabinW * 0.5, cabinTop);
    ctx.lineTo(cabinW * 0.5, cabinTop);
    ctx.lineTo(w * 0.44, lowerTop + h * 0.06);
    ctx.closePath();
    const cabinGrad = ctx.createLinearGradient(0, cabinTop, 0, lowerTop);
    cabinGrad.addColorStop(0, '#dc2626');
    cabinGrad.addColorStop(1, '#991b1b');
    ctx.fillStyle = cabinGrad;
    ctx.fill();

    // Carbon-black roof panel
    roundRectPath(ctx, -cabinW * 0.46, cabinTop - h * 0.015, cabinW * 0.92, h * 0.075, w * 0.03);
    ctx.fillStyle = '#181c24';
    ctx.fill();

    // Shark-fin roof antenna
    ctx.beginPath();
    ctx.moveTo(-w * 0.02, cabinTop - h * 0.01);
    ctx.lineTo(0, cabinTop - h * 0.09);
    ctx.lineTo(w * 0.02, cabinTop - h * 0.01);
    ctx.closePath();
    ctx.fillStyle = '#0f172a';
    ctx.fill();

    // Sloped tinted rear windshield (faces back toward viewer)
    const gTop = cabinTop + h * 0.06;
    const gBot = lowerTop + h * 0.02;
    ctx.beginPath();
    ctx.moveTo(-w * 0.37, gBot);
    ctx.lineTo(-cabinW * 0.42, gTop);
    ctx.lineTo(cabinW * 0.42, gTop);
    ctx.lineTo(w * 0.37, gBot);
    ctx.closePath();
    const gGrad = ctx.createLinearGradient(0, gTop, 0, gBot);
    gGrad.addColorStop(0, theme.isDark ? '#1c283d' : '#536b85');
    gGrad.addColorStop(0.45, '#192231');
    gGrad.addColorStop(1, '#080d14');
    ctx.fillStyle = gGrad;
    ctx.fill();

    // Clean window sheen reflection
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.17)';
    ctx.beginPath();
    ctx.moveTo(-w * 0.25, gTop);
    ctx.lineTo(-w * 0.03, gTop);
    ctx.lineTo(-w * 0.19, gBot);
    ctx.lineTo(-w * 0.38, gBot);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 5. Rear sculpted trunk & muscular haunches
    const bodyGrad = ctx.createLinearGradient(0, lowerTop, 0, bodyBottom);
    bodyGrad.addColorStop(0, '#f43f5e');
    bodyGrad.addColorStop(0.18, '#dc2626');
    bodyGrad.addColorStop(0.68, '#b91c1c');
    bodyGrad.addColorStop(1, '#7f1d1d');
    roundRectPath(ctx, -w * 0.5, lowerTop, w, lowerH, w * 0.09);
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    // Subtle specular shoulder crease
    ctx.fillStyle = 'rgba(255, 220, 220, 0.26)';
    roundRectPath(ctx, -w * 0.44, lowerTop + lowerH * 0.07, w * 0.88, lowerH * 0.1, w * 0.04);
    ctx.fill();

    // 6. Sleek rear carbon GT wing / lip spoiler
    const wingY = lowerTop - h * 0.09;
    // Wing pylons
    ctx.fillStyle = '#111827';
    ctx.fillRect(-w * 0.27, wingY + h * 0.04, w * 0.045, h * 0.11);
    ctx.fillRect(w * 0.225, wingY + h * 0.04, w * 0.045, h * 0.11);
    // Wing airfoil blade
    roundRectPath(ctx, -w * 0.46, wingY, w * 0.92, h * 0.055, w * 0.025);
    ctx.fillStyle = '#141923';
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(-w * 0.43, wingY + 1, w * 0.86, Math.max(1, h * 0.014));

    // 7. Rear carbon diffuser + dual chrome exhaust tips
    roundRectPath(ctx, -w * 0.46, bodyBottom - lowerH * 0.3, w * 0.92, lowerH * 0.3, w * 0.05);
    ctx.fillStyle = '#11161f';
    ctx.fill();

    // Diffuser fins
    ctx.fillStyle = '#262e3d';
    for (const fx of [-w * 0.14, 0, w * 0.14]) {
      ctx.fillRect(fx - 1.5, bodyBottom - lowerH * 0.27, 3, lowerH * 0.26);
    }

    // Dual exhaust pipes
    for (const ex of [-w * 0.32, w * 0.32]) {
      const er = Math.max(2.5, w * 0.044);
      const ey = bodyBottom - lowerH * 0.13;
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(ex, ey, er, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#090d14';
      ctx.beginPath();
      ctx.arc(ex, ey, er * 0.65, 0, Math.PI * 2);
      ctx.fill();

      // Nitro Boost exhaust flames!
      if (player.boosting) {
        const flicker = 0.8 + Math.random() * 0.55;
        const fGrad = ctx.createRadialGradient(ex, ey + er * 0.6, 1, ex, ey + er * 0.8, er * 2.8 * flicker);
        fGrad.addColorStop(0, '#e0f2fe');
        fGrad.addColorStop(0.4, '#38bdf8');
        fGrad.addColorStop(0.75, 'rgba(59, 130, 246, 0.5)');
        fGrad.addColorStop(1, 'rgba(59, 130, 246, 0)');
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.arc(ex, ey + er * 0.8, er * 2.8 * flicker, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 8. Rear LED tail light bar (unmistakable modern sports coupe rear!)
    const tlY = lowerTop + lowerH * 0.23;
    const tlH = lowerH * 0.2;
    this.drawTailLights(ctx, -w * 0.45, tlY, w * 0.27, tlH, player.braking, blinkOn && player.blinkDir === -1, true, theme.isDark || player.braking);
    this.drawTailLights(ctx, w * 0.18, tlY, w * 0.27, tlH, player.braking, blinkOn && player.blinkDir === 1, true, theme.isDark || player.braking);

    // Subtle connecting red LED center strip
    ctx.fillStyle = player.braking ? '#ff3b30' : 'rgba(220, 38, 38, 0.85)';
    ctx.fillRect(-w * 0.18, tlY + tlH * 0.32, w * 0.36, Math.max(1.5, tlH * 0.34));

    // 9. License plate
    const pw = w * 0.24;
    const ph = lowerH * 0.22;
    roundRectPath(ctx, -pw * 0.5, lowerTop + lowerH * 0.46, pw, ph, Math.max(2, ph * 0.18));
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = Math.max(0.8, w * 0.008);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 ${Math.max(6, Math.floor(ph * 0.62))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LR-09', 0, lowerTop + lowerH * 0.575);

    ctx.restore();
  }

  private drawTailLights(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    braking: boolean,
    blinkerOn: boolean,
    isPlayer: boolean,
    glowEnabled: boolean
  ): void {
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;

    if (glowEnabled || braking || isPlayer) {
      const r = Math.max(w, h) * (braking ? 1.45 : 0.95);
      const glow = ctx.createRadialGradient(cx, cy, h * 0.2, cx, cy, r);
      glow.addColorStop(0, braking ? 'rgba(255, 65, 54, 0.62)' : 'rgba(239, 68, 68, 0.32)');
      glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Outer dark housing
    roundRectPath(ctx, x, y, w, h, Math.max(1.5, h * 0.26));
    ctx.fillStyle = '#3b0d0d';
    ctx.fill();

    // Inner bright ruby LED
    roundRectPath(ctx, x + w * 0.08, y + h * 0.16, w * 0.84, h * 0.68, Math.max(1, h * 0.2));
    ctx.fillStyle = braking ? '#ff453a' : '#dc2626';
    ctx.fill();

    if (blinkerOn) {
      roundRectPath(ctx, x + w * 0.05, y + h * 0.12, w * 0.9, h * 0.76, Math.max(1, h * 0.2));
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
    } else if (braking) {
      ctx.fillStyle = 'rgba(255, 224, 210, 0.82)';
      roundRectPath(ctx, x + w * 0.22, y + h * 0.32, w * 0.56, h * 0.36, Math.max(1, h * 0.12));
      ctx.fill();
    }
  }

  private drawParticles(
    ctx: CanvasRenderingContext2D,
    world: WorldSnapshot,
    project: (x: number, y: number, z: number) => ProjectedPoint
  ): void {
    for (const pt of world.particles) {
      if (pt.z < -8) continue;
      const p = project(pt.x, pt.y, pt.z);
      const t = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = t * (pt.kind === 'smoke' ? 0.52 : 0.95);
      ctx.fillStyle = pt.color;
      const radius = Math.max(1.2, pt.size * p.scale * (pt.kind === 'smoke' ? 1.4 - t * 0.5 : t));
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawSpeedLines(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    world: WorldSnapshot
  ): void {
    const speedRatio = Math.max(0, (world.player.speed - 45) / 30);
    const boostAlpha = world.player.boosting ? 0.34 : speedRatio * 0.14;
    if (boostAlpha < 0.02 || world.phase !== 'PLAYING') return;

    ctx.save();
    ctx.strokeStyle = world.player.boosting
      ? `rgba(186, 230, 253, ${boostAlpha})`
      : `rgba(255, 255, 255, ${boostAlpha})`;
    ctx.lineWidth = world.player.boosting ? 2 : 1.2;

    const cx = width * 0.5;
    const cy = height * 0.38;
    const count = world.player.boosting ? 22 : 12;
    for (let i = 0; i < count; i++) {
      const seed = (i * 1.71 + world.elapsed * 9) % (Math.PI * 2);
      const angle = (i / count) * Math.PI * 2 + Math.sin(seed) * 0.08;
      // Keep bottom center clear around player car
      if (angle > Math.PI * 0.25 && angle < Math.PI * 0.75) continue;
      const inner = Math.min(width, height) * (0.28 + ((i * 37 + world.elapsed * 18) % 10) * 0.02);
      const outer = inner + (world.player.boosting ? 110 : 58);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner * 0.65);
      ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer * 0.65);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawCallouts(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    world: WorldSnapshot
  ): void {
    for (const c of world.callouts) {
      const t = Math.max(0, c.life / c.maxLife);
      const rise = (1 - t) * 44;
      const x = c.screenXRatio * width;
      const y = c.screenYRatio * height - rise;

      ctx.save();
      ctx.globalAlpha = Math.min(1, t * 1.45);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = '800 18px "Outfit", sans-serif';
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillText(c.text, x, y + 1.5);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, x, y);

      if (c.subtext) {
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(c.subtext, x, y + 18);
      }

      ctx.restore();
    }
  }
}
