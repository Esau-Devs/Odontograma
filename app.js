(() => {
  'use strict';

  const COLORS = { r: '#d32f2f', b: '#1e5fbf' };
  const FONT_FAMILY = 'DM Sans, Arial, sans-serif';
  const THEME_KEY = 'odontograma_theme';

  const SURFACE_TOOLS = [
    ['Do', 'Diente obturado', 'b'],
    ['C', 'Cariado', 'r'],
    ['CP', 'Caries penetrante', 'r'],
    ['Inc', 'Inlay / onlay', 'b'],
    ['MB', 'Mancha blanca', 'r'],
    ['F', 'Fluorosis', 'r'],
    ['Se', 'Sellador', 'b'],
    ['SP', 'Surco profundo', 'b'],
    ['Hp', 'Hipoplasia de esmalte', 'b']
  ];

  const WHOLE_TOOLS = [
    ['A', 'Ausente', 'b'],
    ['X', 'Exodoncia', 'r'],
    ['R', 'Retenido', 'r'],
    ['PP', 'Pieza de puente', 'b'],
    ['Co', 'Corona', 'b'],
    ['Pr', 'Prótesis removible', 'b'],
    ['EP', 'Enfermedad periodontal', 'r'],
    ['FD', 'Fractura dentaria', 'r'],
    ['MPD', 'Mal posición dentaria', 'r'],
    ['PM', 'Perno muñón', 'b'],
    ['TC', 'Tratamiento de conductos', 'b'],
    ['Imp', 'Implante dental', 'b']
  ];

  const ERASER_TOOL = { code: '_', label: 'Borrar', color: 'r', type: 'e' };

  const ALL_TOOLS = [
    ...SURFACE_TOOLS.map(([code, label, color]) => ({ code, label, color, type: 's' })),
    ...WHOLE_TOOLS.map(([code, label, color]) => ({ code, label, color, type: 'w' }))
  ];

  const TOOL_MAP = new Map(ALL_TOOLS.map(t => [t.code, t]));

  // Estado de la aplicación
  const state = {
    activeTool: TOOL_MAP.get('C'),
    teeth: {},
    resetTimer: null
  };

  const el = {
    svg: document.getElementById('svg'),
    name: document.getElementById('nm'),
    age: document.getElementById('ed'),
    btnTheme: document.getElementById('theme-toggle'),
    btnDownload: document.getElementById('dl'),
    btnReset: document.getElementById('rs'),
    chipsSurface: document.getElementById('cs'),
    chipsWhole: document.getElementById('cw'),
    hint: document.getElementById('hint')
  };

  const getSavedTheme = () => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      return saved === 'dark' || saved === 'light' ? saved : null;
    } catch {
      return null;
    }
  };

  const saveTheme = (theme) => {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignorar si el almacenamiento no está disponible
    }
  };

  const getSystemTheme = () =>
    window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

  const syncThemeButton = (theme) => {
    const isDark = theme === 'dark';
    el.btnTheme.textContent = isDark ? 'Modo claro' : 'Modo oscuro';
    el.btnTheme.setAttribute('aria-pressed', String(isDark));
  };

  const applyTheme = (theme, persist = false) => {
    document.documentElement.setAttribute('data-theme', theme);
    syncThemeButton(theme);
    if (persist) saveTheme(theme);
  };

  const escapeXml = (str) =>
    String(str).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));

  const range = (start, end) => {
    const out = [];
    const step = start <= end ? 1 : -1;
    for (let i = start; i !== end + step; i += step) out.push(i);
    return out;
  };

  const buildRows = () => {
    const rows = [];
    const addRow = (ids, startIndex, y, labelY) => {
      ids.forEach((id, idx) => {
        const k = startIndex + idx;
        rows.push({
          id,
          x: 64 + k * 78 + (k >= 8 ? 58 : 0),
          y,
          ly: labelY
        });
      });
    };

    addRow([...range(18, 11), ...range(21, 28)], 0, 214, 108);
    addRow([...range(55, 51), ...range(61, 65)], 3, 336, 294);
    addRow([...range(85, 81), ...range(71, 75)], 3, 398, 450);
    addRow([...range(48, 41), ...range(31, 38)], 0, 542, 654);
    return rows;
  };

  const ROWS = buildRows();
  const round = (val) => Math.round(val * 10) / 10;
  const pt = (x, y) => `${round(x)} ${round(y)}`;

  function renderTooth(t) {
    const id = t.id;
    const quadrant = Math.floor(id / 10);
    const num = id % 10;
    const isPrimary = quadrant > 4;
    const isUpper = [1, 2, 5, 6].includes(quadrant);
    const dir = isUpper ? -1 : 1;
    const scale = isPrimary ? 1.18 : 1.32;
    const side = [1, 4, 5, 8].includes(quadrant) ? -1 : 1;
    const type = num <= 2 ? 'i' : num === 3 ? 'c' : isPrimary ? 'm' : num <= 5 ? 'p' : 'm';

    const dimensions = {
      i: [num === 1 ? 35 : 30, 32, 46],
      c: [33, 35, 52],
      p: [36, 32, 42],
      m: [num === 6 ? 55 : num === 7 ? 51 : 45, num === 6 ? 39 : num === 7 ? 37 : 33, num === 8 ? 35 : 42]
    }[type];

    const [w, h, L] = dimensions.map(v => v * scale);
    const a = w / 2;
    const b = h / 2;
    const pad = 24;
    const toothData = state.teeth[id] || { z: {} };
    const strokeAttr = 'stroke="#231f20" stroke-width="1.45"';

    const getZoneFill = (zone) => {
      const code = toothData.z[zone];
      if (!code) return '#ffffff';
      const tool = TOOL_MAP.get(code);
      return tool ? COLORS[tool.color] : '#ffffff';
    };

    const y0 = dir * (b * 0.80);
    const cwRatio = { i: 0.70, c: 0.64, p: 0.78, m: 0.86 }[type];
    const cw = a * cwRatio;
    let crownPath = '';

    if (type === 'i') {
      const sl = side * (num === 1 ? 0.04 : 0.10) * a;
      crownPath = `M${pt(-cw, dir * b * 0.92)}C${pt(-cw * 1.12, dir * b * 0.32)} ${pt(-a * 1.04, -dir * b * 0.28)} ${pt(-a * 0.96, -dir * b * 0.80)}Q${pt(-a * 0.86, -dir * b * 1.02)} ${pt(sl, -dir * b * 1.00)}Q${pt(a * 0.86, -dir * b * 0.98)} ${pt(a * 0.96, -dir * b * 0.74)}C${pt(a * 1.04, -dir * b * 0.22)} ${pt(cw * 1.12, dir * b * 0.32)} ${pt(cw, dir * b * 0.92)}Q${pt(0, dir * b * 1.08)} ${pt(-cw, dir * b * 0.92)}Z`;
    } else if (type === 'c') {
      const tip = side * a * 0.06;
      crownPath = `M${pt(-cw, dir * b * 0.92)}C${pt(-a * 1.08, dir * b * 0.26)} ${pt(-a * 1.06, -dir * b * 0.24)} ${pt(-a * 0.58, -dir * b * 0.70)}Q${pt(-a * 0.20, -dir * b * 1.02)} ${pt(tip, -dir * b * 1.12)}Q${pt(a * 0.22, -dir * b * 1.00)} ${pt(a * 0.60, -dir * b * 0.66)}C${pt(a * 1.06, -dir * b * 0.20)} ${pt(a * 1.08, dir * b * 0.26)} ${pt(cw, dir * b * 0.92)}Q${pt(0, dir * b * 1.08)} ${pt(-cw, dir * b * 0.92)}Z`;
    } else if (type === 'p') {
      crownPath = `M${pt(-cw, dir * b * 0.9)}C${pt(-a * 1.12, dir * b * 0.42)} ${pt(-a * 1.12, -dir * b * 0.45)} ${pt(-a * 0.76, -dir * b * 0.86)}Q${pt(-a * 0.45, -dir * b * 1.06)} ${pt(-a * 0.22, -dir * b * 0.96)}Q${pt(0, -dir * b * 0.72)} ${pt(a * 0.22, -dir * b * 0.96)}Q${pt(a * 0.45, -dir * b * 1.06)} ${pt(a * 0.76, -dir * b * 0.86)}C${pt(a * 1.12, -dir * b * 0.45)} ${pt(a * 1.12, dir * b * 0.42)} ${pt(cw, dir * b * 0.9)}Q${pt(0, dir * b * 1.08)} ${pt(-cw, dir * b * 0.9)}Z`;
    } else {
      crownPath = `M${pt(-cw, dir * b * 0.9)}C${pt(-a * 1.15, dir * b * 0.48)} ${pt(-a * 1.12, -dir * b * 0.42)} ${pt(-a * 0.82, -dir * b * 0.84)}Q${pt(-a * 0.55, -dir * b * 1.06)} ${pt(-a * 0.26, -dir * b * 0.95)}Q${pt(0, -dir * b * 0.70)} ${pt(a * 0.26, -dir * b * 0.95)}Q${pt(a * 0.55, -dir * b * 1.06)} ${pt(a * 0.82, -dir * b * 0.84)}C${pt(a * 1.12, -dir * b * 0.42)} ${pt(a * 1.15, dir * b * 0.48)} ${pt(cw, dir * b * 0.9)}Q${pt(a * 0.35, dir * b * 1.06)} ${pt(0, dir * b * 0.94)}Q${pt(-a * 0.35, dir * b * 1.06)} ${pt(-cw, dir * b * 0.9)}Z`;
    }

    const buildRoot = (cx, wd, len, curve, hook = 0, neckW = 0.88) => {
      const y1 = y0 + dir * len;
      const tipX = cx + curve;
      const nw = wd * neckW;
      const c1y = y0 + dir * len * 0.48;
      const c2y = y0 + dir * len * 0.86;
      return `<path d="M${pt(cx - wd, y0)}C${pt(cx - nw, c1y)} ${pt(tipX - wd * 0.62 - hook, c2y)} ${pt(tipX + hook * 0.5, y1)}C${pt(tipX + wd * 0.42 + hook, c2y)} ${pt(cx + nw * 0.92, c1y)} ${pt(cx + wd, y0)}Z" fill="#ffffff" ${strokeAttr} stroke-linejoin="round" pointer-events="none"/>`;
    };

    let rootsSvg = '';
    if (!isPrimary) {
      const dist = -side * (num === 8 ? 5.5 : 3.2);
      if (type === 'm') {
        if (isUpper) {
          rootsSvg += buildRoot(0, a * 0.25, L * 0.94, dist * 0.35, side * 1.8, 0.82);
          rootsSvg += buildRoot(-a * 0.52, a * 0.28, L * 1.08, -a * 0.24 + dist * 0.8, -side * 2.2, 0.86);
          rootsSvg += buildRoot(a * 0.52, a * 0.28, L * 1.05, a * 0.24 + dist * 0.8, side * 2.2, 0.86);
        } else {
          rootsSvg += buildRoot(-a * 0.46, a * 0.33, L * 1.04, -a * 0.16 + dist * 0.85, -side * 1.6, 0.88);
          rootsSvg += buildRoot(a * 0.46, a * 0.33, L * 1.00, a * 0.16 + dist * 0.85, side * 1.6, 0.88);
        }
      } else if (type === 'p') {
        if (num === 4 && isUpper) {
          rootsSvg += buildRoot(-a * 0.25, a * 0.24, L * 1.00, -a * 0.12 + dist * 0.7, -side * 1.5, 0.82);
          rootsSvg += buildRoot(a * 0.25, a * 0.24, L * 1.04, a * 0.12 + dist * 0.8, side * 1.5, 0.82);
        } else {
          rootsSvg += buildRoot(0, a * 0.44, L * 1.05, dist * 0.9, side * 1.4, 0.78);
        }
      } else if (type === 'c') {
        rootsSvg += buildRoot(0, a * 0.46, L * 1.12, dist * 0.85, side * 1.8, 0.74);
      } else {
        rootsSvg += buildRoot(0, a * 0.48, L * 1.04, dist * 0.85, side * 1.2, 0.78);
      }
    }

    const polygons = {
      t: [[-a - pad, -b - pad], [a + pad, -b - pad], [0, 0]],
      r: [[a + pad, -b - pad], [a + pad, b + pad], [0, 0]],
      b: [[a + pad, b + pad], [-a - pad, b + pad], [0, 0]],
      l: [[-a - pad, b + pad], [-a - pad, -b - pad], [0, 0]]
    };

    let zonesSvg = '';
    for (const [zone, pts] of Object.entries(polygons)) {
      const ptsStr = pts.map(p => `${p[0]},${p[1]}`).join(' ');
      zonesSvg += `<polygon class="z" data-z="${zone}" points="${ptsStr}" fill="${getZoneFill(zone)}" stroke="#9b8f8f" stroke-width="0.9"/>`;
    }

    const rCenter = round(Math.min(w, h) * 0.27);
    zonesSvg += `<circle class="z" data-z="c" r="${rCenter}" fill="${getZoneFill('c')}" stroke="#9b8f8f" stroke-width="0.9"/>`;

    let wholeOverlay = '';
    if (toothData.w) {
      const wholeTool = TOOL_MAP.get(toothData.w);
      const col = wholeTool ? COLORS[wholeTool.color] : COLORS.b;
      const rr = Math.max(w, h) / 2 + 3;
      wholeOverlay += `<g pointer-events="none"><circle r="${rr}" fill="none" stroke="${col}" stroke-width="2"/>`;
      if (toothData.w === 'X') {
        wholeOverlay += `<path d="M${-a} ${-b}L${a} ${b}M${a} ${-b}L${-a} ${b}" stroke="${col}" stroke-width="3" stroke-linecap="round"/>`;
      } else if (toothData.w === 'A') {
        wholeOverlay += `<path d="M${-a} 0L${a} 0" stroke="${col}" stroke-width="3" stroke-linecap="round"/>`;
      } else {
        wholeOverlay += `<text y="4" text-anchor="middle" font-size="12" font-weight="700" fill="${col}" stroke="#ffffff" stroke-width="3" paint-order="stroke" font-family="${FONT_FAMILY}">${toothData.w}</text>`;
      }
      wholeOverlay += '</g>';
    }

    return `
      <g data-id="${id}" transform="translate(${t.x} ${t.y})">
        ${rootsSvg}
        <clipPath id="k${id}"><path d="${crownPath}"/></clipPath>
        <g clip-path="url(#k${id})">${zonesSvg}</g>
        <path d="${crownPath}" fill="none" ${strokeAttr} stroke-linejoin="round" pointer-events="none"/>
        ${wholeOverlay}
      </g>
    `;
  }

  function updateHeaderText() {
    const nameNode = document.getElementById('svg-patient-name');
    const ageNode = document.getElementById('svg-patient-age');
    if (nameNode) nameNode.textContent = el.name.value.trim() || '__________________________________';
    if (ageNode) ageNode.textContent = el.age.value.trim() || '___';
  }

  function renderDiagram() {
    const f = `font-family="${FONT_FAMILY}"`;
    const patientName = escapeXml(el.name.value.trim() || '__________________________________');
    const patientAge = escapeXml(el.age.value.trim() || '___');
    const today = new Date().toLocaleDateString('es-SV');

    let svgContent = `
      <rect width="1380" height="860" fill="#ffffff"/>
      <text x="38" y="42" font-size="25" font-weight="700" fill="#2a1f1f" ${f}>Odontograma</text>
      <text x="38" y="64" font-size="13" fill="#8a7b7b" ${f}>Solución Dental · Dra. Karen de Mendoza</text>
      <text x="455" y="42" font-size="16" fill="#2a1f1f" ${f}>Paciente: <tspan id="svg-patient-name" font-weight="700">${patientName}</tspan></text>
      <text x="1075" y="42" font-size="16" fill="#2a1f1f" ${f}>Edad: <tspan id="svg-patient-age" font-weight="700">${patientAge}</tspan></text>
      <text x="455" y="64" font-size="13" fill="#8a7b7b" ${f}>Fecha: ${today}</text>
      <line x1="38" y1="84" x2="1342" y2="84" stroke="#eadfdf"/>
    `;

    ROWS.forEach(t => {
      svgContent += `<text x="${t.x}" y="${t.ly}" text-anchor="middle" font-size="15" font-weight="700" fill="#2a1f1f" ${f}>${t.id}</text>${renderTooth(t)}`;
    });

    svgContent += `
      <line x1="38" y1="680" x2="1342" y2="680" stroke="#eadfdf"/>
      <text x="38" y="706" font-size="14" font-weight="700" fill="#2a1f1f" ${f}>Referencias</text>
    `;

    ALL_TOOLS.forEach((tool, i) => {
      const col = Math.floor(i / 7);
      const row = i % 7;
      const x = 38 + col * 440;
      const y = 732 + row * 18;
      svgContent += `
        <circle cx="${x + 5}" cy="${y - 4}" r="4.8" fill="${COLORS[tool.color]}"/>
        <text x="${x + 18}" y="${y}" font-size="12.5" fill="#2a1f1f" ${f}><tspan font-weight="700">${tool.code}</tspan> ${tool.label}</text>
      `;
    });

    el.svg.innerHTML = svgContent;
  }

  function renderPalette() {
    const createChip = (tool) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.setAttribute('aria-pressed', String(state.activeTool.code === tool.code));

      if (tool.code !== '_') {
        const dot = document.createElement('i');
        dot.style.backgroundColor = COLORS[tool.color];
        btn.appendChild(dot);
        btn.appendChild(document.createTextNode(`${tool.code} · ${tool.label}`));
      } else {
        btn.textContent = tool.label;
      }

      btn.addEventListener('click', () => {
        state.activeTool = tool;
        renderPalette();
        updateHint();
      });
      return btn;
    };

    el.chipsSurface.replaceChildren(...SURFACE_TOOLS.map(([c]) => createChip(TOOL_MAP.get(c))));
    el.chipsWhole.replaceChildren(
      ...WHOLE_TOOLS.map(([c]) => createChip(TOOL_MAP.get(c))),
      createChip(ERASER_TOOL)
    );
  }

  function updateHint() {
    const { type, label } = state.activeTool;
    if (type === 's') {
      el.hint.textContent = `Toca una zona del diente para marcar «${label}». Toca de nuevo para quitarla.`;
    } else if (type === 'w') {
      el.hint.textContent = `Toca cualquier parte del diente para marcar «${label}».`;
    } else {
      el.hint.textContent = 'Toca un diente para borrar todas sus marcas.';
    }
  }

  function clearResetConfirmation() {
    if (state.resetTimer) {
      clearTimeout(state.resetTimer);
      state.resetTimer = null;
    }
    el.btnReset.textContent = 'Nuevo paciente';
    el.btnReset.classList.remove('warn');
  }

  // Eventos
  el.btnTheme.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') || getSystemTheme();
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next, true);
  });

  el.svg.addEventListener('click', (e) => {
    const toothGroup = e.target.closest('[data-id]');
    if (!toothGroup) return;

    const zoneEl = e.target.closest('[data-z]');
    const id = toothGroup.dataset.id;
    const current = state.teeth[id] || { z: {} };
    const { type, code } = state.activeTool;

    if (type === 'e') {
      delete state.teeth[id];
    } else if (type === 's') {
      if (!zoneEl) return;
      const zoneKey = zoneEl.dataset.z;
      current.z[zoneKey] = current.z[zoneKey] === code ? undefined : code;
      state.teeth[id] = current;
    } else {
      current.w = current.w === code ? undefined : code;
      state.teeth[id] = current;
    }

    renderDiagram();
  });

  el.name.addEventListener('input', updateHeaderText);
  el.age.addEventListener('input', updateHeaderText);

  el.btnReset.addEventListener('click', () => {
    if (!state.resetTimer) {
      el.btnReset.textContent = '¿Borrar todo? Confirmar';
      el.btnReset.classList.add('warn');
      state.resetTimer = setTimeout(clearResetConfirmation, 3500);
      return;
    }
    state.teeth = {};
    el.name.value = '';
    el.age.value = '';
    renderDiagram();
    clearResetConfirmation();
  });

  el.btnDownload.addEventListener('click', () => {
    const xml = new XMLSerializer().serializeToString(el.svg);
    const img = new Image();

    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 2760;
      canvas.height = 1720;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      canvas.toBlob((blob) => {
        if (!blob) return;
        const rawName = el.name.value.trim() || 'paciente';
        const slug = rawName
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'paciente';

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `odontograma-${slug}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }, 'image/png');
    };

    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  });

  // Inicialización
  applyTheme(getSavedTheme() || getSystemTheme(), false);
  renderPalette();
  updateHint();
  renderDiagram();
})();