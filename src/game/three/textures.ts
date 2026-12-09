import * as THREE from 'three';

export interface ParisTextures {
  cobbleMap: THREE.CanvasTexture;
  haussmannMap: THREE.CanvasTexture;
  haussmannEmissiveMap: THREE.CanvasTexture;
  eiffelLatticeMap: THREE.CanvasTexture;
  roseWindowMap: THREE.CanvasTexture;
  lawnMap: THREE.CanvasTexture;
  waterNormalMap: THREE.CanvasTexture;
  stoneMap: THREE.CanvasTexture;
  guideArrowMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createParisTextures(maxAnisotropy: number): ParisTextures {
  const created: THREE.Texture[] = [];

  const registerAlbedo = (canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    created.push(tex);
    return tex;
  };

  // 1. Parisian Cobblestones (Pavés)
  const cobbleCanvas = document.createElement('canvas');
  cobbleCanvas.width = 256;
  cobbleCanvas.height = 256;
  const cCtx = cobbleCanvas.getContext('2d')!;
  cCtx.fillStyle = '#4f4c46';
  cCtx.fillRect(0, 0, 256, 256);
  const rows = 12;
  const cols = 8;
  const cellW = 256 / cols;
  const cellH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cellW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = 112 + Math.floor(((r * 13 + c * 29) % 24) - 12);
      const warm = 4 + ((r + c) % 5);
      cCtx.fillStyle = `rgb(${shade + warm}, ${shade}, ${shade - 5})`;
      const x = c * cellW + offset + 1.5;
      const y = r * cellH + 1.5;
      cCtx.fillRect(x, y, cellW - 3, cellH - 3);
      cCtx.fillStyle = 'rgba(255,255,255,0.08)';
      cCtx.fillRect(x, y, cellW - 3, 2);
    }
  }
  const cobbleMap = registerAlbedo(cobbleCanvas, 45, 45);

  // 2. Haussmann Facade (Authentic Lutetian Stone, Shopfront, Balcon filant & Warm Windows)
  const hausCanvas = document.createElement('canvas');
  hausCanvas.width = 512;
  hausCanvas.height = 512;
  const hCtx = hausCanvas.getContext('2d')!;

  const hausEmissiveCanvas = document.createElement('canvas');
  hausEmissiveCanvas.width = 512;
  hausEmissiveCanvas.height = 512;
  const heCtx = hausEmissiveCanvas.getContext('2d')!;
  heCtx.fillStyle = '#000000';
  heCtx.fillRect(0, 0, 512, 512);

  // Lutetian warm cream limestone base
  hCtx.fillStyle = '#e5dcc9';
  hCtx.fillRect(0, 0, 512, 512);

  // Top frieze & sculpted 5th-floor continuous cornice
  hCtx.fillStyle = '#efe7d8';
  hCtx.fillRect(0, 0, 512, 22);
  hCtx.fillStyle = '#c4b69e';
  hCtx.fillRect(0, 22, 512, 5);

  // Ground floor rusticated stone piers + Parisian dark slate-green/bordeaux shopfront
  hCtx.fillStyle = '#cfc3ad';
  hCtx.fillRect(0, 386, 512, 126);
  // Subtle horizontal ashlar stone lines across upper floors
  hCtx.fillStyle = 'rgba(88, 75, 58, 0.16)';
  for (let y = 26; y < 386; y += 22) {
    hCtx.fillRect(0, y, 512, 1.5);
  }
  // Vertical bossage lines on ground floor piers
  hCtx.fillStyle = 'rgba(72, 62, 48, 0.2)';
  for (let y = 392; y < 512; y += 16) {
    hCtx.fillRect(0, y, 512, 2);
  }

  // Ground-floor Parisian shop vitrines (left & right) + central carriage portal (porte cochère)
  const drawShopBay = (bx: number, bw: number, isDoor: boolean) => {
    hCtx.fillStyle = isDoor ? '#2b323b' : '#233b34';
    hCtx.fillRect(bx, 404, bw, 108);
    hCtx.fillStyle = isDoor ? '#463222' : '#1b262e';
    hCtx.fillRect(bx + 8, 418, bw - 16, 94);
    if (!isDoor) {
      // Brass fascia sign strip & warm shop interior glow
      hCtx.fillStyle = '#d4aa57';
      hCtx.fillRect(bx + 4, 408, bw - 8, 6);
      const sGrad = heCtx.createLinearGradient(bx, 420, bx, 510);
      sGrad.addColorStop(0, '#ffd480');
      sGrad.addColorStop(1, '#c77a2b');
      heCtx.fillStyle = sGrad;
      heCtx.fillRect(bx + 10, 422, bw - 20, 86);
      heCtx.fillStyle = '#1d2226';
      heCtx.fillRect(bx + bw / 2 - 2, 422, 4, 86);
    } else {
      // Arched porte cochère double oak panels
      hCtx.fillStyle = '#5c3c24';
      hCtx.fillRect(bx + 12, 424, bw - 24, 88);
      hCtx.fillStyle = '#2d1d11';
      hCtx.fillRect(bx + bw / 2 - 2, 424, 4, 88);
    }
  };
  drawShopBay(20, 152, false);
  drawShopBay(204, 104, true);
  drawShopBay(340, 152, false);

  // Horizontal string courses (bandeaux en pierre de taille)
  hCtx.fillStyle = '#efe7d8';
  hCtx.fillRect(0, 114, 512, 8); // 5th floor balcon filant stone ledge
  hCtx.fillRect(0, 294, 512, 8); // 2nd floor piano nobile ledge
  hCtx.fillRect(0, 382, 512, 10); // Entresol cornice
  hCtx.fillStyle = 'rgba(55, 46, 36, 0.24)';
  hCtx.fillRect(0, 122, 512, 3);
  hCtx.fillRect(0, 302, 512, 3);
  hCtx.fillRect(0, 392, 512, 4);

  // 4 upper floors of tall Parisian casement windows (4 columns)
  const winCols = 4;
  const winRows = 4;
  for (let r = 0; r < winRows; r++) {
    const wy = 32 + r * 88;
    const wh = r === 2 ? 64 : 58; // 2nd floor piano nobile taller windows
    for (let c = 0; c < winCols; c++) {
      const wx = 30 + c * 124;
      const ww = 64;
      // Sculpted limestone pediment lintel & jambs
      hCtx.fillStyle = '#cfc3ae';
      hCtx.fillRect(wx - 6, wy - 7, ww + 12, wh + 10);
      hCtx.fillStyle = '#efe7d8';
      hCtx.fillRect(wx - 8, wy - 9, ww + 16, 5);
      // Dark glass pane
      hCtx.fillStyle = '#1f2b38';
      hCtx.fillRect(wx, wy, ww, wh);
      // French casement mullions
      hCtx.fillStyle = '#ded5c5';
      hCtx.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
      hCtx.fillRect(wx, wy + wh * 0.42, ww, 2.5);

      // Wrought-iron guardrails on all windows; continuous balcony feel on r === 0 & r === 2
      hCtx.fillStyle = '#1b1f24';
      const railY = wy + wh - 17;
      hCtx.fillRect(wx - 4, railY, ww + 8, 2.5);
      for (let b = wx - 2; b <= wx + ww + 2; b += 6) {
        hCtx.fillRect(b, railY, 1.8, 17);
      }

      // Warm lit Parisian apartment windows at night
      const lit = (r * 7 + c * 11) % 3 !== 0;
      if (lit) {
        const grad = heCtx.createLinearGradient(wx, wy, wx, wy + wh);
        grad.addColorStop(0, '#ffd485');
        grad.addColorStop(1, '#d88332');
        heCtx.fillStyle = grad;
        heCtx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        heCtx.fillStyle = '#17130f';
        heCtx.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
        heCtx.fillRect(wx, wy + wh * 0.42, ww, 2.5);
      }
    }
  }

  // Continuous wrought-iron balcony railings along 5th (r=0) and 2nd (r=2) floors
  [96, 276].forEach((by) => {
    hCtx.fillStyle = '#191d22';
    hCtx.fillRect(0, by, 512, 3);
    hCtx.fillRect(0, by + 16, 512, 2.5);
    for (let x = 4; x < 512; x += 8) {
      hCtx.fillRect(x, by, 2, 18);
    }
    // Stone corbel brackets beneath balconies
    hCtx.fillStyle = '#cbbda6';
    for (let x = 22; x < 512; x += 62) {
      hCtx.fillRect(x, by + 24, 10, 7);
    }
  });

  const haussmannMap = registerAlbedo(hausCanvas, 1, 1);
  const haussmannEmissiveMap = registerAlbedo(hausEmissiveCanvas, 1, 1);

  // 3. Eiffel Iron Lattice Texture (with transparency)
  const eiffelCanvas = document.createElement('canvas');
  eiffelCanvas.width = 256;
  eiffelCanvas.height = 256;
  const eCtx = eiffelCanvas.getContext('2d')!;
  eCtx.clearRect(0, 0, 256, 256);
  eCtx.strokeStyle = '#6c5647';
  eCtx.lineWidth = 14;
  // Outer frame
  eCtx.strokeRect(4, 4, 248, 248);
  // Diagonal lattice X-bracing
  eCtx.lineWidth = 9;
  for (let i = 0; i < 4; i++) {
    const y0 = i * 64;
    const y1 = (i + 1) * 64;
    eCtx.beginPath();
    eCtx.moveTo(8, y0);
    eCtx.lineTo(248, y1);
    eCtx.moveTo(248, y0);
    eCtx.lineTo(8, y1);
    eCtx.stroke();
    eCtx.lineWidth = 6;
    eCtx.beginPath();
    eCtx.moveTo(8, y0);
    eCtx.lineTo(248, y0);
    eCtx.stroke();
    eCtx.lineWidth = 9;
  }
  const eiffelLatticeMap = registerAlbedo(eiffelCanvas, 1, 3);

  // 4. Notre-Dame Rose Window Stained Glass
  const roseCanvas = document.createElement('canvas');
  roseCanvas.width = 256;
  roseCanvas.height = 256;
  const rCtx = roseCanvas.getContext('2d')!;
  rCtx.fillStyle = '#16141a';
  rCtx.fillRect(0, 0, 256, 256);
  const cx = 128;
  const cy = 128;
  const palette = ['#2158b8', '#c83246', '#e0a938', '#2c8c7c', '#6e3ba6'];
  for (let ring = 3; ring >= 1; ring--) {
    const rad = ring * 36;
    const petals = ring * 8;
    for (let i = 0; i < petals; i++) {
      const a0 = (i / petals) * Math.PI * 2;
      const a1 = ((i + 0.82) / petals) * Math.PI * 2;
      rCtx.beginPath();
      rCtx.moveTo(cx, cy);
      rCtx.arc(cx, cy, rad, a0, a1);
      rCtx.closePath();
      rCtx.fillStyle = palette[(i + ring) % palette.length];
      rCtx.fill();
      rCtx.strokeStyle = '#121015';
      rCtx.lineWidth = 3;
      rCtx.stroke();
    }
  }
  rCtx.beginPath();
  rCtx.arc(cx, cy, 16, 0, Math.PI * 2);
  rCtx.fillStyle = '#f3c65f';
  rCtx.fill();
  const roseWindowMap = registerAlbedo(roseCanvas, 1, 1);

  // 5. Champ-de-Mars / Tuileries Lawn Texture
  const lawnCanvas = document.createElement('canvas');
  lawnCanvas.width = 256;
  lawnCanvas.height = 256;
  const lCtx = lawnCanvas.getContext('2d')!;
  lCtx.fillStyle = '#4e7340';
  lCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) {
    lCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
    lCtx.fillRect(i * 32, 0, 32, 256);
  }
  const lawnMap = registerAlbedo(lawnCanvas, 6, 12);

  // 6. Monumental Stone Ashlar Texture
  const stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = 256;
  stoneCanvas.height = 256;
  const sCtx = stoneCanvas.getContext('2d')!;
  sCtx.fillStyle = '#dfd4be';
  sCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    const y = r * 32;
    sCtx.fillStyle = 'rgba(85, 72, 55, 0.14)';
    sCtx.fillRect(0, y, 256, 2);
    const offset = (r % 2) * 32;
    for (let c = 0; c < 4; c++) {
      const x = (c * 64 + offset) % 256;
      sCtx.fillRect(x, y, 2, 32);
    }
  }
  const stoneMap = registerAlbedo(stoneCanvas, 2, 2);

  // 7. Seine Water Normal Map (Linear NoColorSpace)
  const waterCanvas = document.createElement('canvas');
  waterCanvas.width = 256;
  waterCanvas.height = 256;
  const wCtx = waterCanvas.getContext('2d')!;
  const imgData = wCtx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const u = (x / 256) * Math.PI * 2;
      const v = (y / 256) * Math.PI * 2;
      const dx =
        Math.cos(u * 4 + v * 2) * 0.35 + Math.cos(u * 7 - v * 5) * 0.2;
      const dy =
        Math.sin(v * 6 + u * 3) * 0.35 + Math.sin(v * 9 + u * 2) * 0.2;
      const idx = (y * 256 + x) * 4;
      imgData.data[idx] = Math.floor((dx * 0.5 + 0.5) * 255);
      imgData.data[idx + 1] = Math.floor((dy * 0.5 + 0.5) * 255);
      imgData.data[idx + 2] = 240;
      imgData.data[idx + 3] = 255;
    }
  }
  wCtx.putImageData(imgData, 0, 0);
  const waterNormalMap = new THREE.CanvasTexture(waterCanvas);
  waterNormalMap.colorSpace = THREE.NoColorSpace;
  waterNormalMap.wrapS = THREE.RepeatWrapping;
  waterNormalMap.wrapT = THREE.RepeatWrapping;
  waterNormalMap.repeat.set(18, 5);
  waterNormalMap.anisotropy = maxAnisotropy;
  waterNormalMap.needsUpdate = true;
  created.push(waterNormalMap);

  // 8. Mission Ground Guidance Chevrons (Glowing Cyan & Gold)
  const guideCanvas = document.createElement('canvas');
  guideCanvas.width = 128;
  guideCanvas.height = 128;
  const gCtx = guideCanvas.getContext('2d')!;
  gCtx.clearRect(0, 0, 128, 128);

  // Soft outer lane rails
  const laneGrad = gCtx.createLinearGradient(0, 0, 128, 0);
  laneGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
  laneGrad.addColorStop(0.18, 'rgba(56, 189, 248, 0.25)');
  laneGrad.addColorStop(0.5, 'rgba(231, 184, 90, 0.22)');
  laneGrad.addColorStop(0.82, 'rgba(56, 189, 248, 0.25)');
  laneGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  gCtx.fillStyle = laneGrad;
  gCtx.fillRect(0, 0, 128, 128);

  // Crisp glowing forward chevron (pointing toward +V / top of canvas)
  gCtx.strokeStyle = '#38bdf8';
  gCtx.lineWidth = 14;
  gCtx.lineCap = 'round';
  gCtx.lineJoin = 'round';
  gCtx.beginPath();
  gCtx.moveTo(26, 92);
  gCtx.lineTo(64, 34);
  gCtx.lineTo(102, 92);
  gCtx.stroke();

  gCtx.strokeStyle = '#fef08a';
  gCtx.lineWidth = 6;
  gCtx.beginPath();
  gCtx.moveTo(30, 92);
  gCtx.lineTo(64, 38);
  gCtx.lineTo(98, 92);
  gCtx.stroke();

  const guideArrowMap = registerAlbedo(guideCanvas, 1, 4);

  return {
    cobbleMap,
    haussmannMap,
    haussmannEmissiveMap,
    eiffelLatticeMap,
    roseWindowMap,
    lawnMap,
    waterNormalMap,
    stoneMap,
    guideArrowMap,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
