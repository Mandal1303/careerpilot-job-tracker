import * as THREE from 'three';

export interface ProceduralTexturePack {
  brushedBump: THREE.CanvasTexture;
  territoryDial: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  floorGrid: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates 100% procedural CanvasTextures (zero external URLs / zero 404s)
 * calibrated for ACESFilmic PBR lighting and grazing-angle anisotropy.
 */
export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  // 1. Anodized brushed metal bump/roughness texture (linear data space)
  const brushCanvas = document.createElement('canvas');
  brushCanvas.width = 512;
  brushCanvas.height = 512;
  const bCtx = brushCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y++) {
    const shade = 112 + Math.floor(Math.sin(y * 0.45) * 14 + ((y * 73) % 29) - 14);
    bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bCtx.fillRect(0, y, 512, 1);
  }
  for (let i = 0; i < 420; i++) {
    const y = (i * 37) % 512;
    const x = (i * 97) % 512;
    const len = 60 + ((i * 23) % 180);
    const val = i % 2 === 0 ? 158 : 96;
    bCtx.fillStyle = `rgba(${val},${val},${val},0.28)`;
    bCtx.fillRect(x, y, len, 1);
  }

  const brushedBump = new THREE.CanvasTexture(brushCanvas);
  brushedBump.wrapS = THREE.RepeatWrapping;
  brushedBump.wrapT = THREE.RepeatWrapping;
  brushedBump.repeat.set(3, 3);
  brushedBump.anisotropy = maxAnisotropy;

  // 2. Precision radial territory compass dial (SRGBColorSpace)
  const dialCanvas = document.createElement('canvas');
  dialCanvas.width = 1024;
  dialCanvas.height = 1024;
  const dCtx = dialCanvas.getContext('2d')!;
  const cx = 512;
  const cy = 512;

  // Deep obsidian anodized platter base
  const dialGrad = dCtx.createRadialGradient(cx, cy, 40, cx, cy, 500);
  dialGrad.addColorStop(0, '#1c1b18');
  dialGrad.addColorStop(0.58, '#121210');
  dialGrad.addColorStop(0.92, '#0c0c0b');
  dialGrad.addColorStop(1, '#1a1812');
  dCtx.fillStyle = dialGrad;
  dCtx.fillRect(0, 0, 1024, 1024);

  // Subtle concentric latitude/territory rings
  [120, 210, 300, 390, 455, 480].forEach((radius, idx) => {
    dCtx.beginPath();
    dCtx.arc(cx, cy, radius, 0, Math.PI * 2);
    dCtx.strokeStyle =
      idx === 4 ? 'rgba(255, 214, 10, 0.52)' : idx === 2 ? 'rgba(16, 185, 129, 0.28)' : 'rgba(255, 214, 10, 0.16)';
    dCtx.lineWidth = idx === 4 ? 3 : 1.5;
    dCtx.stroke();
  });

  // 72 radial precision compass ticks (36 major for 36 states/UTs + 36 minor)
  for (let i = 0; i < 72; i++) {
    const angle = (i / 72) * Math.PI * 2;
    const isMajor = i % 2 === 0;
    const isCardinal = i % 18 === 0;
    const rOuter = 472;
    const rInner = isCardinal ? 430 : isMajor ? 446 : 458;

    dCtx.beginPath();
    dCtx.moveTo(cx + Math.cos(angle) * rInner, cy + Math.sin(angle) * rInner);
    dCtx.lineTo(cx + Math.cos(angle) * rOuter, cy + Math.sin(angle) * rOuter);
    dCtx.strokeStyle = isCardinal
      ? 'rgba(255, 214, 10, 0.92)'
      : isMajor
        ? 'rgba(247, 243, 223, 0.45)'
        : 'rgba(168, 163, 138, 0.22)';
    dCtx.lineWidth = isCardinal ? 3.5 : isMajor ? 2 : 1;
    dCtx.stroke();
  }

  // Stylized geometric India peninsula silhouette guide in the center of the platter
  dCtx.save();
  dCtx.beginPath();
  const indiaOutline: [number, number][] = [
    [475, 210], [535, 235], [585, 290], [670, 345], [725, 365],
    [680, 420], [630, 435], [610, 505], [565, 590], [520, 715],
    [492, 768], [462, 710], [428, 595], [395, 505], [340, 455],
    [352, 395], [400, 355], [435, 285],
  ];
  indiaOutline.forEach(([x, y], idx) => {
    if (idx === 0) dCtx.moveTo(x, y);
    else dCtx.lineTo(x, y);
  });
  dCtx.closePath();
  dCtx.fillStyle = 'rgba(255, 214, 10, 0.06)';
  dCtx.fill();
  dCtx.strokeStyle = 'rgba(255, 214, 10, 0.34)';
  dCtx.lineWidth = 2;
  dCtx.stroke();
  dCtx.restore();

  // Subtle crosshairs
  dCtx.strokeStyle = 'rgba(255, 214, 10, 0.14)';
  dCtx.lineWidth = 1;
  dCtx.beginPath();
  dCtx.moveTo(cx - 425, cy);
  dCtx.lineTo(cx + 425, cy);
  dCtx.moveTo(cx, cy - 425);
  dCtx.lineTo(cx, cy + 425);
  dCtx.stroke();

  const territoryDial = new THREE.CanvasTexture(dialCanvas);
  territoryDial.colorSpace = THREE.SRGBColorSpace;
  territoryDial.anisotropy = maxAnisotropy;

  // 3. Soft radial contact shadow texture
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 512;
  shadowCanvas.height = 512;
  const sCtx = shadowCanvas.getContext('2d')!;
  const sGrad = sCtx.createRadialGradient(256, 256, 20, 256, 256, 250);
  sGrad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  sGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
  sGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 512, 512);

  const contactShadow = new THREE.CanvasTexture(shadowCanvas);

  // 4. Subtle architectural studio floor grid
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 512;
  floorCanvas.height = 512;
  const fCtx = floorCanvas.getContext('2d')!;
  fCtx.fillStyle = '#090909';
  fCtx.fillRect(0, 0, 512, 512);
  fCtx.strokeStyle = 'rgba(255, 214, 10, 0.08)';
  fCtx.lineWidth = 2;
  fCtx.strokeRect(1, 1, 510, 510);
  fCtx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
  fCtx.lineWidth = 1;
  fCtx.beginPath();
  fCtx.moveTo(256, 0);
  fCtx.lineTo(256, 512);
  fCtx.moveTo(0, 256);
  fCtx.lineTo(512, 256);
  fCtx.stroke();

  const floorGrid = new THREE.CanvasTexture(floorCanvas);
  floorGrid.colorSpace = THREE.SRGBColorSpace;
  floorGrid.wrapS = THREE.RepeatWrapping;
  floorGrid.wrapT = THREE.RepeatWrapping;
  floorGrid.repeat.set(16, 16);
  floorGrid.anisotropy = maxAnisotropy;

  return {
    brushedBump,
    territoryDial,
    contactShadow,
    floorGrid,
    dispose: () => {
      brushedBump.dispose();
      territoryDial.dispose();
      contactShadow.dispose();
      floorGrid.dispose();
    },
  };
}
