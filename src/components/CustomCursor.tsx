import React, { useEffect, useRef } from 'react';
import { ThemeMode } from '../types';

interface CustomCursorProps {
  themeMode: ThemeMode;
}

interface StarNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  hueIndex: number;
  rotation: number;
  spin: number;
  phase: number;
}

interface Droplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  hueIndex: number;
  gravity: number;
}

interface RefractionPulse {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  speed: number;
  alpha: number;
  lensEl: HTMLDivElement | null;
  dispEl: SVGFEDisplacementMapElement | null;
}

const INTERACTIVE_SELECTOR =
  'a, button, input, textarea, select, label, [role="button"], .cursor-pointer';

const MAX_STARS = 26;
const CONNECT_DIST = 68;
const POOL_BASE_SIZE = 280;

const LIGHT_PALETTE = [
  { r: 217, g: 119, b: 6 },   // Warm amber
  { r: 225, g: 29, b: 72 },   // Rose coral
  { r: 2, g: 132, b: 199 }    // Ocean sapphire
];

const DARK_PALETTE = [
  { r: 251, g: 191, b: 36 },  // Luminous gold
  { r: 244, g: 114, b: 182 }, // Soft aurora pink
  { r: 56, g: 189, b: 248 }   // Crystal aqua
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Generates a smooth concentric water wave displacement map for localized
 * optical refraction synchronized with each click plunge.
 */
function createWaterRippleMapDataUrl(size = 192): string {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const half = (size - 1) / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const r = Math.hypot(dx, dy);
      let rChan = 128;
      let gChan = 128;

      if (r < 0.96 && r > 0.0001) {
        const rn = r / 0.96;
        const edgeTaper = rn > 0.78 ? Math.cos(((rn - 0.78) / 0.22) * (Math.PI / 2)) : 1;
        const centerTaper = rn < 0.06 ? rn / 0.06 : 1;
        const wave = Math.sin(rn * Math.PI * 8) * edgeTaper * centerTaper;
        const nx = dx / r;
        const ny = dy / r;
        rChan = Math.max(0, Math.min(255, Math.round(128 + nx * wave * 126)));
        gChan = Math.max(0, Math.min(255, Math.round(128 + ny * wave * 126)));
      }

      const idx = (y * size + x) * 4;
      data[idx] = rChan;
      data[idx + 1] = gChan;
      data[idx + 2] = 128;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

export const CustomCursor: React.FC<CustomCursorProps> = ({ themeMode }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lensPoolRef = useRef<HTMLDivElement>(null);
  const rippleFeImagesRef = useRef<(SVGFEImageElement | null)[]>([]);
  const rippleDispsRef = useRef<(SVGFEDisplacementMapElement | null)[]>([]);
  const isDarkRef = useRef(themeMode === 'dark');

  useEffect(() => {
    isDarkRef.current = themeMode === 'dark';
  }, [themeMode]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const finePointer = window.matchMedia('(pointer: fine) and (hover: hover)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!finePointer.matches || reducedMotion.matches) return;

    const canvas = canvasRef.current;
    const lensPool = lensPoolRef.current;
    if (!canvas || !lensPool) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    // Populate SVG displacement maps once (zero per-frame decoding flicker)
    const rippleUrl = createWaterRippleMapDataUrl(192);
    rippleFeImagesRef.current.forEach((el) => {
      if (el && rippleUrl) el.setAttribute('href', rippleUrl);
    });

    // Pool of 3 reusable localized optical refraction lenses for click waves
    const lensSlotNodes: HTMLDivElement[] = [];
    const lensSlotBusy = [false, false, false];
    for (let i = 0; i < 3; i++) {
      const div = document.createElement('div');
      div.style.position = 'fixed';
      div.style.left = '0px';
      div.style.top = '0px';
      div.style.width = `${POOL_BASE_SIZE}px`;
      div.style.height = `${POOL_BASE_SIZE}px`;
      div.style.borderRadius = '9999px';
      div.style.overflow = 'hidden';
      div.style.pointerEvents = 'none';
      div.style.opacity = '0';
      div.style.willChange = 'transform, opacity';
      div.style.backdropFilter = `url(#cursor-water-ripple-${i}) brightness(1.03) contrast(1.06) saturate(1.1)`;
      lensPool.appendChild(div);
      lensSlotNodes.push(div);
    }

    // Offscreen low-res simulation canvas for click-triggered real-time 2D wave-equation water
    const simCanvas = document.createElement('canvas');
    const simCtx = simCanvas.getContext('2d');
    if (!simCtx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let simW = 200;
    let simH = Math.max(80, Math.round((height / Math.max(1, width)) * simW));
    let bufferA = new Float32Array(simW * simH);
    let bufferB = new Float32Array(simW * simH);
    let simImgData = simCtx.createImageData(simW, simH);
    const damping = 0.948;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const nextSimW = Math.min(220, Math.max(140, Math.round(width / 7)));
      const nextSimH = Math.max(80, Math.round((height / Math.max(1, width)) * nextSimW));
      if (nextSimW !== simW || nextSimH !== simH) {
        simW = nextSimW;
        simH = nextSimH;
        bufferA = new Float32Array(simW * simH);
        bufferB = new Float32Array(simW * simH);
        simImgData = simCtx.createImageData(simW, simH);
      }
      simCanvas.width = simW;
      simCanvas.height = simH;
    };
    resize();

    const disturbWater = (clientX: number, clientY: number, radiusCells: number, strength: number) => {
      const cx = (clientX / Math.max(1, width)) * simW;
      const cy = (clientY / Math.max(1, height)) * simH;
      const rInt = Math.ceil(radiusCells);
      const minX = Math.max(1, Math.floor(cx - rInt));
      const maxX = Math.min(simW - 2, Math.ceil(cx + rInt));
      const minY = Math.max(1, Math.floor(cy - rInt));
      const maxY = Math.min(simH - 2, Math.ceil(cy + rInt));
      const r2 = radiusCells * radiusCells;

      for (let y = minY; y <= maxY; y++) {
        const dy = y - cy;
        const row = y * simW;
        for (let x = minX; x <= maxX; x++) {
          const dx = x - cx;
          const d2 = dx * dx + dy * dy;
          if (d2 <= r2) {
            const falloff = Math.cos((Math.sqrt(d2) / radiusCells) * (Math.PI / 2));
            bufferA[row + x] += strength * falloff * falloff;
          }
        }
      }
    };

    const stars: StarNode[] = [];
    const droplets: Droplet[] = [];
    const pulses: RefractionPulse[] = [];

    const spawnStarNode = (x: number, y: number, speedBoost: number) => {
      const angle = Math.random() * Math.PI * 2;
      const speed = (0.16 + Math.random() * 0.42) * speedBoost;
      stars.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.14,
        size: 1.4 + Math.random() * 2.1,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.42,
        hueIndex: Math.floor(Math.random() * 3),
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 2.6,
        phase: Math.random() * Math.PI * 2
      });
      if (stars.length > MAX_STARS) stars.shift();
    };

    const releaseLensSlot = (p: RefractionPulse) => {
      if (!p.lensEl) return;
      const slotIdx = lensSlotNodes.indexOf(p.lensEl);
      if (slotIdx !== -1) lensSlotBusy[slotIdx] = false;
      p.lensEl.style.opacity = '0';
      if (p.dispEl) p.dispEl.setAttribute('scale', '0');
      p.lensEl = null;
      p.dispEl = null;
    };

    const spawnRefractionPulse = (x: number, y: number) => {
      let slotIdx = lensSlotBusy.indexOf(false);
      if (slotIdx === -1) {
        const oldest = pulses.find((p) => p.lensEl !== null);
        if (oldest && oldest.lensEl) {
          slotIdx = lensSlotNodes.indexOf(oldest.lensEl);
          releaseLensSlot(oldest);
        }
      }
      const lensEl = slotIdx !== -1 ? lensSlotNodes[slotIdx] : null;
      const dispEl = slotIdx !== -1 ? rippleDispsRef.current[slotIdx] : null;
      if (slotIdx !== -1) lensSlotBusy[slotIdx] = true;

      pulses.push({
        x,
        y,
        radius: 8,
        maxRadius: 102,
        speed: 88,
        alpha: 1,
        lensEl,
        dispEl
      });
    };

    let rafId: number | null = null;
    let lastTime = performance.now();
    let stepAccumulator = 0;
    const FIXED_STEP = 1 / 60;

    let pointerX = -200;
    let pointerY = -200;
    let headX = -200;
    let headY = -200;
    let isInside = false;
    let isHovering = false;
    let hoverBlend = 0;
    let visibility = 0;
    let starAccumulator = 0;
    let waterEnergy = 0;

    const stepWaveSimulation = () => {
      let energy = 0;
      const w = simW;
      const h = simH;

      for (let y = 1; y < h - 1; y++) {
        const row = y * w;
        const rowUp = row - w;
        const rowDown = row + w;
        for (let x = 1; x < w - 1; x++) {
          const i = row + x;
          let next = (bufferA[i - 1] + bufferA[i + 1] + bufferA[rowUp + x] + bufferA[rowDown + x]) * 0.5 - bufferB[i];
          next *= damping;
          if (next > -0.02 && next < 0.02) {
            next = 0;
          } else {
            energy += Math.abs(next);
          }
          bufferB[i] = next;
        }
      }

      // Soft reflective pool boundaries
      for (let x = 0; x < w; x++) {
        bufferB[x] = bufferB[w + x] * 0.72;
        bufferB[(h - 1) * w + x] = bufferB[(h - 2) * w + x] * 0.72;
      }
      for (let y = 0; y < h; y++) {
        const row = y * w;
        bufferB[row] = bufferB[row + 1] * 0.72;
        bufferB[row + w - 1] = bufferB[row + w - 2] * 0.72;
      }

      const tmp = bufferA;
      bufferA = bufferB;
      bufferB = tmp;
      waterEnergy = energy;
    };

    const renderWaterCanvas = (isDark: boolean) => {
      const data = simImgData.data;
      const w = simW;
      const h = simH;

      for (let y = 1; y < h - 1; y++) {
        const row = y * w;
        const rowUp = row - w;
        const rowDown = row + w;
        for (let x = 1; x < w - 1; x++) {
          const i = row + x;
          const idx = i * 4;

          const dx = bufferA[i - 1] - bufferA[i + 1];
          const dy = bufferA[rowUp + x] - bufferA[rowDown + x];
          const slopeMag = Math.abs(dx) + Math.abs(dy);

          if (slopeMag < 0.35) {
            data[idx + 3] = 0;
            continue;
          }

          const light = (dx * 0.707 + dy * 0.707) * 0.042;
          const heightVal = bufferA[i];
          const intensity = Math.min(1, slopeMag * 0.0145);

          if (light >= 0) {
            const spec = Math.min(1, Math.pow(light, 0.85));
            if (isDark) {
              data[idx] = Math.round(lerp(56, 232, spec));
              data[idx + 1] = Math.round(lerp(189, 248, spec));
              data[idx + 2] = Math.round(lerp(248, 255, spec));
              data[idx + 3] = Math.min(205, Math.round((spec * 0.78 + intensity * 0.28) * 210));
            } else {
              data[idx] = Math.round(lerp(14, 255, spec * 0.88));
              data[idx + 1] = Math.round(lerp(165, 255, spec * 0.92));
              data[idx + 2] = Math.round(lerp(233, 255, spec * 0.96));
              data[idx + 3] = Math.min(190, Math.round((spec * 0.72 + intensity * 0.32) * 195));
            }
          } else {
            const shade = Math.min(1, Math.pow(-light, 0.9));
            const aquaTint = Math.min(1, Math.max(0, -heightVal * 0.012));
            if (isDark) {
              data[idx] = Math.round(lerp(4, 14, aquaTint));
              data[idx + 1] = Math.round(lerp(26, 74, aquaTint));
              data[idx + 2] = Math.round(lerp(56, 118, aquaTint));
              data[idx + 3] = Math.min(175, Math.round((shade * 0.68 + intensity * 0.22) * 185));
            } else {
              data[idx] = Math.round(lerp(12, 3, shade));
              data[idx + 1] = Math.round(lerp(105, 74, shade));
              data[idx + 2] = Math.round(lerp(168, 128, shade));
              data[idx + 3] = Math.min(115, Math.round((shade * 0.44 + intensity * 0.24) * 125));
            }
          }
        }
      }

      simCtx.putImageData(simImgData, 0, 0);
      ctx.drawImage(simCanvas, 0, 0, width, height);
    };

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      // Only step wave physics when water has energy from clicks
      if (waterEnergy > 0.2 || pulses.length > 0) {
        stepAccumulator += dt;
        let steps = 0;
        while (stepAccumulator >= FIXED_STEP && steps < 3) {
          stepWaveSimulation();
          stepAccumulator -= FIXED_STEP;
          steps++;
        }
      }

      ctx.clearRect(0, 0, width, height);
      const isDark = isDarkRef.current;
      const palette = isDark ? DARK_PALETTE : LIGHT_PALETTE;
      const c0 = palette[0];
      const c1 = palette[1];
      const c2 = palette[2];

      // 1. Render click-triggered real-time 2D wave-equation water ripples
      if (waterEnergy > 0.2) {
        renderWaterCanvas(isDark);
      }

      // 2. Update localized optical refraction pulses strictly at click points
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        p.radius += p.speed * dt;
        const progress = Math.min(1, p.radius / p.maxRadius);
        p.alpha = Math.pow(1 - progress, 1.35);

        if (p.alpha <= 0.015 || p.radius >= p.maxRadius) {
          releaseLensSlot(p);
          pulses.splice(i, 1);
          continue;
        }

        if (p.lensEl) {
          const scale = Math.max(16, p.radius * 2) / POOL_BASE_SIZE;
          p.lensEl.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -50%) scale(${scale.toFixed(4)})`;
          p.lensEl.style.opacity = `${Math.min(1, p.alpha * 1.1).toFixed(3)}`;
          if (p.dispEl) {
            const osc = 0.8 + 0.2 * Math.sin(progress * Math.PI * 5);
            const dispStrength = 38 * Math.pow(1 - progress, 0.85) * osc;
            p.dispEl.setAttribute('scale', dispStrength.toFixed(2));
          }
        }
      }

      // 3. Smoothly track cursor head for constellation move animation
      headX = lerp(headX, pointerX, 1 - Math.exp(-22 * dt));
      headY = lerp(headY, pointerY, 1 - Math.exp(-22 * dt));
      hoverBlend = lerp(hoverBlend, isHovering ? 1 : 0, 1 - Math.exp(-14 * dt));
      visibility = lerp(visibility, isInside ? 1 : 0, 1 - Math.exp(-13 * dt));

      // Update drifting constellation nodes
      for (let i = stars.length - 1; i >= 0; i--) {
        const s = stars[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          stars.splice(i, 1);
          continue;
        }
        s.x += s.vx * 60 * dt;
        s.y += s.vy * 60 * dt;
        s.vx *= Math.pow(0.96, 60 * dt);
        s.vy *= Math.pow(0.96, 60 * dt);
        s.rotation += s.spin * dt;
      }

      // 4. Gradient constellation threads, translucent micro-facets & luminous twinkling stars
      if (stars.length > 0) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineWidth = 0.9 + hoverBlend * 0.25;
        const maxDist = CONNECT_DIST + hoverBlend * 16;
        const lineAlphaBase = isDark ? 0.4 : 0.32;
        const facetAlphaBase = isDark ? 0.055 : 0.04;

        // Crystalline micro-triangle sheen when 3 stars cluster closely
        let facetsDrawn = 0;
        for (let i = 0; i < stars.length && facetsDrawn < 14; i++) {
          const a = stars[i];
          const aFade = Math.sin((1 - a.life / a.maxLife) * (Math.PI / 2));
          for (let j = i + 1; j < stars.length && facetsDrawn < 14; j++) {
            const b = stars[j];
            const dab = Math.hypot(a.x - b.x, a.y - b.y);
            if (dab >= maxDist) continue;
            const bFade = Math.sin((1 - b.life / b.maxLife) * (Math.PI / 2));
            for (let k = j + 1; k < stars.length && facetsDrawn < 14; k++) {
              const c = stars[k];
              const dbc = Math.hypot(b.x - c.x, b.y - c.y);
              if (dbc >= maxDist) continue;
              const dac = Math.hypot(a.x - c.x, a.y - c.y);
              if (dac >= maxDist) continue;
              const cFade = Math.sin((1 - c.life / c.maxLife) * (Math.PI / 2));
              const col = palette[a.hueIndex % palette.length];
              const proximity = (1 - dab / maxDist) * (1 - dbc / maxDist);
              const fAlpha = Math.min(aFade, bFade, cFade) * proximity * facetAlphaBase * 2.4;
              if (fAlpha > 0.008) {
                ctx.fillStyle = `rgba(${col.r}, ${col.g}, ${col.b}, ${fAlpha.toFixed(3)})`;
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.lineTo(c.x, c.y);
                ctx.closePath();
                ctx.fill();
                facetsDrawn++;
              }
            }
          }
        }

        // Smooth color-blended constellation filaments
        for (let i = 0; i < stars.length; i++) {
          const a = stars[i];
          const aFade = Math.sin((1 - a.life / a.maxLife) * (Math.PI / 2));
          const colA = palette[a.hueIndex % palette.length];

          // Luminous thread linking close stars directly to the active pointer tip
          if (isInside && visibility > 0.05) {
            const dp = Math.hypot(a.x - headX, a.y - headY);
            if (dp < maxDist * 1.18) {
              const alpha = (1 - dp / (maxDist * 1.18)) * aFade * lineAlphaBase * 1.2 * visibility;
              const tipGrad = ctx.createLinearGradient(headX, headY, a.x, a.y);
              tipGrad.addColorStop(
                0,
                `rgba(${isDark ? 255 : colA.r}, ${isDark ? 248 : colA.g}, ${isDark ? 225 : colA.b}, ${(alpha * 0.95).toFixed(3)})`
              );
              tipGrad.addColorStop(1, `rgba(${colA.r}, ${colA.g}, ${colA.b}, ${(alpha * 0.55).toFixed(3)})`);
              ctx.strokeStyle = tipGrad;
              ctx.beginPath();
              ctx.moveTo(headX, headY);
              ctx.lineTo(a.x, a.y);
              ctx.stroke();
            }
          }

          for (let j = i + 1; j < stars.length; j++) {
            const b = stars[j];
            const dist = Math.hypot(a.x - b.x, a.y - b.y);
            if (dist < maxDist) {
              const bFade = Math.sin((1 - b.life / b.maxLife) * (Math.PI / 2));
              const colB = palette[b.hueIndex % palette.length];
              const alpha = (1 - dist / maxDist) * Math.min(aFade, bFade) * lineAlphaBase;
              if (alpha > 0.01) {
                const segGrad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
                segGrad.addColorStop(0, `rgba(${colA.r}, ${colA.g}, ${colA.b}, ${alpha.toFixed(3)})`);
                segGrad.addColorStop(1, `rgba(${colB.r}, ${colB.g}, ${colB.b}, ${alpha.toFixed(3)})`);
                ctx.strokeStyle = segGrad;
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.stroke();
              }
            }
          }
        }

        // Crisp twinkling 4-point micro-spark vertices with soft radial glow halo
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          const p = s.life / s.maxLife;
          const fade = Math.sin((1 - p) * (Math.PI / 2));
          const twinkle = 0.8 + 0.2 * Math.sin(now * 0.008 + s.phase);
          const col = palette[s.hueIndex % palette.length];
          const r = s.size * (1 - p * 0.4) * twinkle;
          const innerR = r * 0.32;
          const alpha = fade * twinkle * (isDark ? 0.94 : 0.84);

          // Soft luminous twinkle halo behind each star
          const haloR = r * 3.1;
          const halo = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, haloR);
          halo.addColorStop(0, `rgba(${col.r}, ${col.g}, ${col.b}, ${(alpha * (isDark ? 0.36 : 0.24)).toFixed(3)})`);
          halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(s.x, s.y, haloR, 0, Math.PI * 2);
          ctx.fill();

          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.rotation);
          ctx.fillStyle = `rgba(${col.r}, ${col.g}, ${col.b}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const ang = (k * Math.PI) / 4;
            const rad = k % 2 === 0 ? r * 1.48 : innerR;
            const px = Math.cos(ang) * rad;
            const py = Math.sin(ang) * rad;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();

          // Tiny crisp white-hot center glint
          ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.85).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(0.55, r * 0.28), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // 5. Floating round trail pearls & delicate click splash droplets
      for (let i = droplets.length - 1; i >= 0; i--) {
        const d = droplets[i];
        d.life += dt;
        if (d.life >= d.maxLife) {
          droplets.splice(i, 1);
          continue;
        }
        const p = d.life / d.maxLife;
        if (d.gravity) d.vy += d.gravity * dt;
        d.x += d.vx * 60 * dt;
        d.y += d.vy * 60 * dt;
        d.vx *= Math.pow(0.92, 60 * dt);
        d.vy *= Math.pow(0.92, 60 * dt);

        const col = palette[d.hueIndex % palette.length];
        const alpha = Math.sin((1 - p) * (Math.PI / 2)) * (isDark ? 0.9 : 0.78);
        const r = d.size * (1 - p * 0.45);

        ctx.fillStyle = `rgba(${col.r}, ${col.g}, ${col.b}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, r, 0, Math.PI * 2);
        ctx.fill();

        if (r > 1.4) {
          ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.75})`;
          ctx.beginPath();
          ctx.arc(d.x - r * 0.28, d.y - r * 0.28, r * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const moveDist = Math.hypot(pointerX - headX, pointerY - headY);
      const stillActive =
        stars.length > 0 ||
        droplets.length > 0 ||
        waterEnergy > 0.2 ||
        pulses.length > 0 ||
        moveDist > 0.35 ||
        Math.abs(hoverBlend - (isHovering ? 1 : 0)) > 0.01 ||
        (!isInside && visibility > 0.01);

      if (stillActive) {
        rafId = requestAnimationFrame(renderFrame);
      } else {
        rafId = null;
      }
    };

    const ensureLoop = () => {
      if (rafId === null) {
        lastTime = performance.now();
        stepAccumulator = 0;
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;

      const prevX = pointerX;
      const prevY = pointerY;
      pointerX = e.clientX;
      pointerY = e.clientY;

      if (!isInside) {
        headX = pointerX;
        headY = pointerY;
        isInside = true;
      } else {
        const dist = Math.hypot(pointerX - prevX, pointerY - prevY);
        starAccumulator += dist;
        if (starAccumulator >= 14) {
          starAccumulator = 0;
          spawnStarNode(pointerX, pointerY, Math.min(1.6, 0.55 + dist * 0.018));
        }
      }

      const target = e.target as HTMLElement | null;
      isHovering = Boolean(target?.closest?.(INTERACTIVE_SELECTOR));
      ensureLoop();
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      // Trigger compact real-time 2D wave-equation water ripples only on click
      disturbWater(e.clientX, e.clientY, 3.8, 165);
      waterEnergy = Math.max(waterEnergy, 10);
      spawnRefractionPulse(e.clientX, e.clientY);

      const count = 6;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const speed = 0.75 + Math.random() * 0.95;
        droplets.push({
          x: e.clientX,
          y: e.clientY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.3,
          size: 1.4 + Math.random() * 1.6,
          life: 0,
          maxLife: 0.44 + Math.random() * 0.22,
          hueIndex: 2,
          gravity: 1.85
        });
      }
      if (droplets.length > 56) droplets.splice(0, droplets.length - 56);

      // Delicate twinkling micro-star burst unifying move & click styles
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + Math.random() * 0.6;
        const sp = 0.65 + Math.random() * 0.8;
        stars.push({
          x: e.clientX,
          y: e.clientY,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp,
          size: 2.0 + Math.random() * 1.4,
          life: 0,
          maxLife: 0.62 + Math.random() * 0.25,
          hueIndex: i % 3,
          rotation: ang,
          spin: (Math.random() - 0.5) * 4,
          phase: Math.random() * Math.PI * 2
        });
      }
      if (stars.length > MAX_STARS) stars.splice(0, stars.length - MAX_STARS);

      ensureLoop();
    };

    const handleMouseLeave = () => {
      isInside = false;
      ensureLoop();
    };

    const handleWindowBlur = () => {
      isInside = false;
      ensureLoop();
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('blur', handleWindowBlur);
    document.documentElement.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      pulses.forEach((p) => releaseLensSlot(p));
      lensSlotNodes.forEach((node) => node.remove());
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('blur', handleWindowBlur);
      document.documentElement.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-[9998] hidden overflow-hidden md:block"
      aria-hidden="true"
    >
      {/* Hidden SVG Optical Filters for Click Water Refraction */}
      <svg className="pointer-events-none absolute h-0 w-0" aria-hidden="true">
        <defs>
          {[0, 1, 2].map((idx) => (
            <filter
              key={idx}
              id={`cursor-water-ripple-${idx}`}
              x="0%"
              y="0%"
              width="100%"
              height="100%"
              colorInterpolationFilters="sRGB"
            >
              <feImage
                ref={(el) => {
                  rippleFeImagesRef.current[idx] = el;
                }}
                x="0"
                y="0"
                width="100%"
                height="100%"
                preserveAspectRatio="none"
                result={`rippleMap-${idx}`}
              />
              <feDisplacementMap
                ref={(el) => {
                  rippleDispsRef.current[idx] = el;
                }}
                in="SourceGraphic"
                in2={`rippleMap-${idx}`}
                scale="0"
                xChannelSelector="R"
                yChannelSelector="G"
              />
            </filter>
          ))}
        </defs>
      </svg>

      {/* Move Liquid Ribbon Trail & Pearls + Click Real-time 2D Water Ripples */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 z-[9999]"
      />

      {/* Pool Container for Localized Click Underwater Refraction Lenses */}
      <div ref={lensPoolRef} className="pointer-events-none fixed inset-0 z-[9997] overflow-hidden" />
    </div>
  );
};
