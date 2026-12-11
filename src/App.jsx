import React, { useEffect, useRef, useState } from 'react';

const initialAxes = [
  { id: 2, name: 'Agency', low: 'SCORE REPRODUCTION', high: 'CO-CREATIVITY & SHARED AGENCY', lowValue: 35, highValue: 65 },
  { id: 5, name: 'Ontology of the work', low: 'FIXED WORK', high: 'OPEN & MUTABLE WORK', lowValue: 30, highValue: 80 },
  { id: 4, name: 'Temporal involvement', low: 'INVOLVEMENT IN PERFORMANCE ONLY', high: 'INVOLVEMENT IN CREATION PROCESS & POST-ANALYSIS', lowValue: 45, highValue: 70 },
  { id: 1, name: 'Mediality', low: 'PURE ACOUSTIC SOUND', high: 'TRANSDISCIPLINARITY & MULTIMEDIA', lowValue: 35, highValue: 75 },
  { id: 3, name: 'Performer’s role', low: 'SCORE-CENTRIC INTERPRETER', high: 'SOURCE OF SONIC & VISUAL MATERIALS', lowValue: 40, highValue: 55 },
  { id: 6, name: 'Hybridisation', low: 'IDIOMATIC TECHNIQUES', high: 'HYBRID DIGITAL-PHYSICAL TECHNIQUES', lowValue: 40, highValue: 60 },
];

const clamp = (number) => Math.max(0, Math.min(100, Number(number) || 0));
const makeValues = (axes) => Object.fromEntries(axes.map(axis => [axis.id, {
  lowValue: clamp(axis.lowValue ?? 50), highValue: clamp(axis.highValue ?? 50),
}]));
const palette = ['#5689A6', '#C77956', '#77936C', '#9974B4', '#B28C43', '#528D86'];
const initialProfiles = [{ id: 1, name: 'My perspective', color: palette[0], visible: true, locked: false, notes: '', values: makeValues(initialAxes) }];

function App() {
  const [axes, setAxes] = useState(initialAxes);
  const [title, setTitle] = useState('Post-Musical Performer');
  const [profiles, setProfiles] = useState(initialProfiles);
  const [activeProfileId, setActiveProfileId] = useState(1);
  const [centerLabel, setCenterLabel] = useState('Subject of analysis');
  const [showArrows, setShowArrows] = useState(false);
  const [message, setMessage] = useState('');
  const [presentationMode, setPresentationMode] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState('png');
  const [exportIncludeNotes, setExportIncludeNotes] = useState(false);
  const [exportProfileIds, setExportProfileIds] = useState([]);
  const [exportBusy, setExportBusy] = useState(false);
  const [comparisonOpen, setComparisonOpen] = useState(false);
  const [comparisonAId, setComparisonAId] = useState(null);
  const [comparisonBId, setComparisonBId] = useState(null);
  const [showComparisonIndicator, setShowComparisonIndicator] = useState(false);
  const fileInputRef = useRef(null);
  const svgRef = useRef(null);
  const dragging = useRef(null);
  // Project history: a snapshot is saved before each edit. Repeated edits to the
  // same field within 700 ms count as one action; a point drag is always one action.
  const historyRef = useRef({ past: [], future: [], lastKey: null, lastTime: 0 });
  const [, setHistoryRevision] = useState(0);
  const projectRef = useRef(null);
  projectRef.current = { axes, title, profiles, activeProfileId, centerLabel, showArrows };
  const refreshHistory = () => setHistoryRevision(n => n + 1);
  const snapshot = () => structuredClone(projectRef.current);
  const recordEdit = (key, group = false) => {
    const history = historyRef.current;
    const now = Date.now();
    const grouped = group && history.lastKey === key && now - history.lastTime < 700 && history.future.length === 0;
    if (!grouped) {
      history.past.push(snapshot());
      if (history.past.length > 100) history.past.shift();
      history.future = [];
    }
    history.lastKey = group ? key : null;
    history.lastTime = now;
    refreshHistory();
  };
  const restoreSnapshot = (state) => {
    dragging.current = null;
    projectRef.current = state;
    setAxes(state.axes);
    setTitle(state.title);
    setProfiles(state.profiles);
    setActiveProfileId(state.activeProfileId);
    setCenterLabel(state.centerLabel);
    setShowArrows(state.showArrows);
    setMessage('');
  };
  const undo = () => {
    const history = historyRef.current;
    if (!history.past.length) return;
    const previous = history.past.pop();
    history.future.push(snapshot());
    history.lastKey = null;
    restoreSnapshot(previous);
    refreshHistory();
  };
  const redo = () => {
    const history = historyRef.current;
    if (!history.future.length) return;
    const next = history.future.pop();
    history.past.push(snapshot());
    history.lastKey = null;
    restoreSnapshot(next);
    refreshHistory();
  };
  const historyActions = useRef({ undo, redo });
  historyActions.current = { undo, redo };
  useEffect(() => {
    const onKeyDown = event => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === 'z' || key === 'y') {
        event.preventDefault();
        if (key === 'y' || event.shiftKey) historyActions.current.redo();
        else historyActions.current.undo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
  const activeProfile = profiles.find(p => p.id === activeProfileId) ?? profiles[0];
  const activeColor = activeProfile?.color ?? palette[0];
  // Comparison is read-only and does not change profile values or edit history.
  const comparisonA = profiles.find(p => p.id === comparisonAId) ?? profiles[0];
  const comparisonB = profiles.find(p => p.id === comparisonBId && p.id !== comparisonA?.id)
    ?? profiles.find(p => p.id !== comparisonA?.id);
  const comparisonRows = comparisonA && comparisonB ? axes.flatMap(axis =>
    ['low', 'high'].map(side => {
      const field = side === 'low' ? 'lowValue' : 'highValue';
      const a = clamp(comparisonA.values?.[axis.id]?.[field] ?? 50);
      const b = clamp(comparisonB.values?.[axis.id]?.[field] ?? 50);
      return { key: `${axis.id}-${side}`, axis: axis.name,
        pole: side === 'low' ? axis.low : axis.high, side, a, b, difference: b - a };
    })) : [];
  const meanAbsoluteDifference = comparisonRows.length
    ? comparisonRows.reduce((total, row) => total + Math.abs(row.difference), 0) / comparisonRows.length
    : 0;
  const updateProfile = (id, patch) => {
    recordEdit(`profile-${id}-${Object.keys(patch).join('-')}`, true);
    setProfiles(current => current.map(profile => profile.id === id ? { ...profile, ...patch } : profile));
    setMessage('');
  };
  const updateValue = (profileId, axisId, side, value) => {
    if (profiles.find(p => p.id === profileId)?.locked) return;
    if (!dragging.current) recordEdit(`value-${profileId}-${axisId}-${side}`, true);
    setProfiles(current => current.map(profile => profile.id !== profileId ? profile : {
      ...profile,
      values: { ...profile.values, [axisId]: {
        ...(profile.values[axisId] ?? { lowValue: 50, highValue: 50 }),
        [side === 'low' ? 'lowValue' : 'highValue']: clamp(value),
      } },
    }));
    setMessage('');
  };
  const addProfile = () => {
    recordEdit('add-profile');
    const id = Math.max(0, ...profiles.map(p => p.id)) + 1;
    setProfiles(current => [...current, {
      id, name: `Profile ${current.length + 1}`, color: palette[(current.length) % palette.length],
      visible: true, locked: false, notes: '', values: makeValues(axes),
    }]);
    setActiveProfileId(id);
    setMessage('');
  };
  const duplicateProfile = (id) => {
    const source = profiles.find(p => p.id === id);
    if (!source) return;
    recordEdit('duplicate-profile');
    const newId = Math.max(0, ...profiles.map(p => p.id)) + 1;
    setProfiles(current => [...current, {
      ...source, id: newId, name: `${source.name} (copy)`, visible: true,
      color: palette[current.length % palette.length],
      values: Object.fromEntries(Object.entries(source.values).map(([key, value]) => [key, { ...value }])),
    }]);
    setActiveProfileId(newId);
    setMessage('');
  };
  const removeProfile = (id) => {
    if (profiles.length <= 1) return;
    recordEdit('remove-profile');
    const remaining = profiles.filter(p => p.id !== id);
    setProfiles(remaining);
    if (activeProfileId === id) setActiveProfileId(remaining[0].id);
    setMessage('');
  };

  const cx = 500;
  const cy = 500;
  const radius = 265;
  const labelRadius = 377;
  const cardWidth = 162;
  const cardHeight = 68;

  // Each of the six axes is a complete line, with two independently adjustable poles.
  // Default order across the upper semicircle: Agency (left), Ontology,
  // Temporal involvement, Mediality (top), Performer’s role, Hybridisation.
  // Agency is reversed so SCORE REPRODUCTION is at the left endpoint.
  const angleFor = (index, side) => {
    const upperAngle = -Math.PI + Math.PI * index / axes.length;
    const highAngle = index === 0 ? 0 : upperAngle;
    return highAngle + (side === 'low' ? Math.PI : 0);
  };

  const position = (index, side, value) => {
    const angle = angleFor(index, side);
    const distance = radius * clamp(value) / 100;
    return [cx + Math.cos(angle) * distance, cy + Math.sin(angle) * distance];
  };

  const rays = axes.flatMap((axis, index) => [
    { axis, index, side: 'high', angle: angleFor(index, 'high') },
    { axis, index, side: 'low', angle: angleFor(index, 'low') },
  ]).sort((a, b) => a.angle - b.angle);
  const valueFor = (profile, ray) => clamp(profile?.values?.[ray.axis.id]?.[ray.side === 'low' ? 'lowValue' : 'highValue'] ?? 50);

  const smoothPath = (points) => {
    if (points.length < 3) return '';
    const tension = 0.65;
    let path = `M ${points[0][0]} ${points[0][1]}`;
    for (let i = 0; i < points.length; i++) {
      const previous = points[(i - 1 + points.length) % points.length];
      const current = points[i];
      const next = points[(i + 1) % points.length];
      const afterNext = points[(i + 2) % points.length];
      const c1x = current[0] + (next[0] - previous[0]) * tension / 6;
      const c1y = current[1] + (next[1] - previous[1]) * tension / 6;
      const c2x = next[0] - (afterNext[0] - current[0]) * tension / 6;
      const c2y = next[1] - (afterNext[1] - current[1]) * tension / 6;
      path += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${next[0]} ${next[1]}`;
    }
    return path + ' Z';
  };

  const updateAxis = (id, field, value) => {
    recordEdit(`axis-${id}-${field}`, true);
    setAxes(current => current.map(axis => axis.id === id ? { ...axis, [field]: value } : axis));
    setMessage('');
  };

  const startDragging = (event, id, side) => {
    event.preventDefault();
    if (!activeProfile?.visible || activeProfile.locked) return;
    recordEdit('drag-point');
    dragging.current = { id, side, profileId: activeProfile.id };
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* optional */ }
  };

  const handlePointerMove = (event) => {
    if (!dragging.current || !svgRef.current) return;
    const svg = svgRef.current;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const pointer = svg.createSVGPoint();
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    const local = pointer.matrixTransform(matrix.inverse());
    const { id, side, profileId } = dragging.current;
    const index = axes.findIndex(axis => axis.id === id);
    if (index < 0) return;
    const angle = angleFor(index, side);
    const projectedDistance = (local.x - cx) * Math.cos(angle) + (local.y - cy) * Math.sin(angle);
    const value = clamp(Math.round(projectedDistance / radius * 100));
    updateValue(profileId, id, side, value);
  };

  const stopDragging = () => { dragging.current = null; };

  const addAxis = () => {
    recordEdit('add-axis');
    const id = Math.max(0, ...axes.map(axis => axis.id)) + 1;
    setAxes(current => [...current, {
      id, name: `New axis ${current.length + 1}`, low: 'TRADITIONAL POLE',
      high: 'EXPANDED POLE', lowValue: 50, highValue: 50,
    }]);
    setProfiles(current => current.map(profile => ({
      ...profile, values: { ...profile.values, [id]: { lowValue: 50, highValue: 50 } },
    })));
    setMessage('');
  };

  const removeAxis = (id) => {
    if (axes.length <= 3) return;
    recordEdit('remove-axis');
    setAxes(current => current.filter(axis => axis.id !== id));
    setProfiles(current => current.map(profile => {
      const values = { ...profile.values };
      delete values[id];
      return { ...profile, values };
    }));
    setMessage('');
  };

  const openExport = () => {
    setExportProfileIds(profiles.filter(profile => profile.visible).map(profile => profile.id));
    setExportFormat('png');
    setExportIncludeNotes(false);
    setExportOpen(true);
    setMessage('');
  };

  const exportFilename = () => (title || 'diagram').trim().replace(/[^a-z0-9-_]/gi, '-') || 'diagram';

  const downloadBlob = (blob, extension) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${exportFilename()}.${extension}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  // Use native SVG labels instead of foreignObject so SVG, PNG and PDF exports
  // are portable across browsers and independent of HTML rendering support.
  const exportSvgString = (selectedIds) => {
    if (!svgRef.current) throw new Error('Diagram unavailable');
    const ns = 'http://www.w3.org/2000/svg';
    const clone = svgRef.current.cloneNode(true);
    clone.setAttribute('xmlns', ns);
    clone.setAttribute('width', '1000');
    clone.setAttribute('height', '1000');
    clone.removeAttribute('style');
    const background = document.createElementNS(ns, 'rect');
    background.setAttribute('width', '1000');
    background.setAttribute('height', '1000');
    background.setAttribute('fill', '#ffffff');
    clone.insertBefore(background, clone.firstChild);
    // Remove the screen-only profile shapes and drag handles, then draw only
    // the profiles selected in the export dialog.
    clone.querySelectorAll('[data-profile-shape], [data-drag-handle]').forEach(node => node.remove());
    const insertionPoint = clone.querySelector('[data-diagram-centre]');
    for (const profile of profiles.filter(p => selectedIds.includes(p.id))) {
      const shape = document.createElementNS(ns, 'path');
      shape.setAttribute('d', smoothPath(rays.map(ray => position(ray.index, ray.side, valueFor(profile, ray)))));
      shape.setAttribute('fill', profile.color);
      shape.setAttribute('fill-opacity', '0.22');
      shape.setAttribute('stroke', profile.color);
      shape.setAttribute('stroke-width', '4');
      shape.setAttribute('stroke-linejoin', 'round');
      clone.insertBefore(shape, insertionPoint);
    }
    const wrap = (value, maxChars, maxLines) => {
      const words = String(value).trim().split(/\s+/);
      const lines = [];
      let line = '';
      for (const word of words) {
        if ((line + ' ' + word).trim().length > maxChars && line) {
          lines.push(line);
          line = word;
        } else line = (line + ' ' + word).trim();
      }
      if (line) lines.push(line);
      if (lines.length > maxLines) {
        const kept = lines.slice(0, maxLines);
        kept[maxLines - 1] = lines.slice(maxLines - 1).join(' ');
        lines.splice(0, lines.length, ...kept);
      }
      return lines.map(line => line.length > maxChars + 5 ? line.slice(0, maxChars + 2) + '…' : line);
    };
    clone.querySelectorAll('foreignObject').forEach((foreign, index) => {
      const ray = rays[index];
      if (!ray) { foreign.remove(); return; }
      const x = Number(foreign.getAttribute('x'));
      const y = Number(foreign.getAttribute('y'));
      const group = document.createElementNS(ns, 'g');
      const rect = document.createElementNS(ns, 'rect');
      for (const [key, val] of Object.entries({ x, y, width: cardWidth, height: cardHeight, rx: 9, fill: '#fbfbfa', stroke: '#d5dcde' })) rect.setAttribute(key, String(val));
      group.appendChild(rect);
      const textLine = (text, yy, size, color, weight) => {
        const element = document.createElementNS(ns, 'text');
        element.setAttribute('x', String(x + cardWidth / 2));
        element.setAttribute('y', String(yy));
        element.setAttribute('text-anchor', 'middle');
        element.setAttribute('font-family', 'Arial, sans-serif');
        element.setAttribute('font-size', String(size));
        element.setAttribute('font-weight', String(weight));
        element.setAttribute('fill', color);
        element.textContent = text;
        group.appendChild(element);
      };
      const names = wrap(ray.axis.name.toUpperCase(), 25, 2);
      const pole = wrap(ray.side === 'low' ? ray.axis.low : ray.axis.high, 25, 3);
      const totalHeight = names.length * 11 + 4 + pole.length * 12;
      let yy = y + (cardHeight - totalHeight) / 2 + 9;
      names.forEach(line => { textLine(line, yy, 9.5, '#637179', 700); yy += 11; });
      yy += 4;
      pole.forEach(line => { textLine(line, yy, 10.5, '#27343b', 600); yy += 12; });
      foreign.replaceWith(group);
    });
    return new XMLSerializer().serializeToString(clone);
  };

  const svgToCanvas = (svgText) => new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' }));
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 2000;
        canvas.height = 2000;
        const context = canvas.getContext('2d');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas);
      } catch (error) { reject(error); }
      finally { URL.revokeObjectURL(url); }
    };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not render diagram')); };
    image.src = url;
  });

  // Build PDF pages from canvases. Rendering text onto canvas preserves accents,
  // Unicode characters and line wrapping without loading external PDF libraries.
  const notesToCanvases = (selectedProfiles) => {
    const width = 1240, height = 1754, margin = 105, lineHeight = 32;
    const pages = [];
    let canvas, ctx, y;
    const newPage = () => {
      canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#253740'; ctx.font = 'bold 34px Arial, sans-serif';
      ctx.fillText('Profile notes', margin, 120);
      ctx.strokeStyle = '#d6dfe3'; ctx.beginPath();
      ctx.moveTo(margin, 147); ctx.lineTo(width - margin, 147); ctx.stroke();
      y = 202; pages.push(canvas);
    };
    const ensureRoom = (needed) => { if (y + needed > height - 110) newPage(); };
    const writeWrapped = (text, font, color, step) => {
      ctx.font = font; ctx.fillStyle = color;
      const maxWidth = width - margin * 2;
      const paragraphs = String(text).replace(/\r\n?/g, '\n').split('\n');
      paragraphs.forEach(paragraph => {
        if (!paragraph.trim()) { ensureRoom(step); y += step; return; }
        let line = '';
        paragraph.split(/\s+/).forEach(word => {
          const candidate = line ? `${line} ${word}` : word;
          if (ctx.measureText(candidate).width > maxWidth && line) {
            ensureRoom(step); ctx.font = font; ctx.fillStyle = color;
            ctx.fillText(line, margin, y); y += step; line = word;
          } else line = candidate;
          // Split exceptionally long unbroken words without losing characters.
          while (ctx.measureText(line).width > maxWidth && line.length > 1) {
            let cut = line.length - 1;
            while (cut > 1 && ctx.measureText(line.slice(0, cut)).width > maxWidth) cut--;
            ensureRoom(step); ctx.font = font; ctx.fillStyle = color;
            ctx.fillText(line.slice(0, cut), margin, y); y += step;
            line = line.slice(cut);
          }
        });
        if (line) { ensureRoom(step); ctx.font = font; ctx.fillStyle = color; ctx.fillText(line, margin, y); y += step; }
      });
    };
    newPage();
    selectedProfiles.forEach((profile, index) => {
      ensureRoom(130);
      if (index) y += 28;
      writeWrapped(profile.name || 'Unnamed profile', 'bold 29px Arial, sans-serif', '#253740', 40);
      y += 10;
      writeWrapped(profile.notes?.trim() || '(No notes added)', '24px Arial, sans-serif', '#43525a', lineHeight);
      y += 35;
    });
    return pages;
  };

  const canvasesToPdf = (canvases) => {
    const encoder = new TextEncoder();
    const pieces = [], offsets = [0];
    let offset = 0;
    const push = bytes => { pieces.push(bytes); offset += bytes.length; };
    const txt = value => push(encoder.encode(value));
    const object = (id, body) => { offsets[id] = offset; txt(`${id} 0 obj\n${body}\nendobj\n`); };
    const kids = canvases.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
    txt('%PDF-1.4\n');
    object(1, '<< /Type /Catalog /Pages 2 0 R >>');
    object(2, `<< /Type /Pages /Kids [${kids}] /Count ${canvases.length} >>`);
    canvases.forEach((canvas, i) => {
      const pageId = 3 + i * 3, imageId = pageId + 1, contentId = pageId + 2;
      const jpeg = Uint8Array.from(atob(canvas.toDataURL('image/jpeg', 0.94).split(',')[1]), c => c.charCodeAt(0));
      const pageWidth = 595, pageHeight = Math.round(pageWidth * canvas.height / canvas.width);
      object(pageId, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /Im1 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`);
      offsets[imageId] = offset;
      txt(`${imageId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
      push(jpeg); txt('\nendstream\nendobj\n');
      const content = `q\n${pageWidth} 0 0 ${pageHeight} 0 0 cm\n/Im1 Do\nQ\n`;
      object(contentId, `<< /Length ${encoder.encode(content).length} >>\nstream\n${content}endstream`);
    });
    const xref = offset, count = 2 + canvases.length * 3;
    txt(`xref\n0 ${count + 1}\n0000000000 65535 f \n`);
    for (let id = 1; id <= count; id++) txt(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
    txt(`trailer\n<< /Size ${count + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
    return new Blob(pieces, { type: 'application/pdf' });
  };

  // CSV is an optional data export: one row per pole and selected profile.
  const exportCsvString = (selectedIds) => {
    const quote = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [['Profile', 'Axis', 'Pole', 'Value']];
    profiles.filter(profile => selectedIds.includes(profile.id)).forEach(profile => {
      axes.forEach(axis => {
        const values = profile.values?.[axis.id] || {};
        rows.push([profile.name, axis.name, axis.low, clamp(values.lowValue ?? axis.lowValue ?? 50)]);
        rows.push([profile.name, axis.name, axis.high, clamp(values.highValue ?? axis.highValue ?? 50)]);
      });
    });
    return '\uFEFF' + rows.map(row => row.map(quote).join(',')).join('\r\n');
  };

  const exportDiagram = async () => {
    if (!exportProfileIds.length || exportBusy) return;
    setExportBusy(true);
    try {
      if (exportFormat === 'csv') {
        downloadBlob(new Blob([exportCsvString(exportProfileIds)], { type: 'text/csv;charset=utf-8' }), 'csv');
      } else {
        const svg = exportSvgString(exportProfileIds);
        if (exportFormat === 'svg') {
          downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), 'svg');
        } else {
          const canvas = await svgToCanvas(svg);
          if (exportFormat === 'png') {
            const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
            if (!blob) throw new Error('Could not create PNG');
            downloadBlob(blob, 'png');
          } else {
            const selected = profiles.filter(profile => exportProfileIds.includes(profile.id));
            const pages = exportIncludeNotes ? [canvas, ...notesToCanvases(selected)] : [canvas];
            downloadBlob(canvasesToPdf(pages), 'pdf');
          }
        }
      }
      setExportOpen(false);
      setMessage(`Diagram exported as ${exportFormat.toUpperCase()}.`);
    } catch (error) {
      setMessage(`Export failed: ${error.message}`);
    } finally { setExportBusy(false); }
  };

  const saveDiagram = () => {
    const diagram = {
      format: 'Post-Musical Performer Diagram', version: 6,
      title, centerLabel, showArrows, axes, profiles, activeProfileId,
    };
    const blob = new Blob([JSON.stringify(diagram, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(title || 'my-diagram').trim().replace(/[^a-z0-9-_]/gi, '-')}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setMessage('Diagram saved to your computer.');
  };

  const openDiagram = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const diagram = JSON.parse(await file.text());
      if (!Array.isArray(diagram.axes) || diagram.axes.length < 3 || !diagram.axes.every(axis =>
        typeof axis.name === 'string' && typeof axis.low === 'string' &&
        typeof axis.high === 'string')) throw new Error('Invalid diagram');
      const importedAxes = diagram.axes.map((axis, index) => ({
        id: axis.id ?? index + 1,
        name: axis.name, low: axis.low, high: axis.high,
        lowValue: clamp(axis.lowValue ?? 50),
        highValue: clamp(axis.highValue ?? axis.value ?? 50),
      }));
      let importedProfiles;
      if (Array.isArray(diagram.profiles) && diagram.profiles.length > 0) {
        importedProfiles = diagram.profiles.map((profile, index) => ({
          id: index + 1,
          name: typeof profile.name === 'string' ? profile.name : `Profile ${index + 1}`,
          color: /^#[0-9a-f]{6}$/i.test(profile.color) ? profile.color : palette[index % palette.length],
          visible: profile.visible !== false,
          locked: profile.locked === true,
          notes: typeof profile.notes === 'string' ? profile.notes : '',
          values: Object.fromEntries(importedAxes.map(axis => {
            const saved = profile.values?.[axis.id] ?? profile.values?.[String(axis.id)] ?? {};
            return [axis.id, {
              lowValue: clamp(saved.lowValue ?? axis.lowValue),
              highValue: clamp(saved.highValue ?? axis.highValue),
            }];
          })),
        }));
      } else {
        // Compatibility with older, single-profile JSON diagrams.
        importedProfiles = [{
          id: 1,
          name: typeof diagram.profileName === 'string' ? diagram.profileName : 'My perspective',
          color: /^#[0-9a-f]{6}$/i.test(diagram.color) ? diagram.color : palette[0],
          visible: true,
          locked: false,
          notes: typeof diagram.notes === 'string' ? diagram.notes : '',
          values: makeValues(importedAxes),
        }];
      }
      setAxes(importedAxes);
      setProfiles(importedProfiles);
      setActiveProfileId(importedProfiles[0].id);
      setTitle(typeof diagram.title === 'string' ? diagram.title : 'Post-Musical Performer');
      setCenterLabel(typeof diagram.centerLabel === 'string' ? diagram.centerLabel : 'Subject of analysis');
      setShowArrows(diagram.showArrows === true);
      historyRef.current = { past: [], future: [], lastKey: null, lastTime: 0 };
      refreshHistory();
      setMessage('Diagram opened successfully.');
    } catch {
      setMessage('Could not open this file. Please select a valid diagram JSON file.');
    }
    event.target.value = '';
  };

  const arrowShape = (index, side) => {
    const angle = angleFor(index, side);
    const tip = radius + 9;
    const base = radius - 4;
    const px = cx + Math.cos(angle) * tip;
    const py = cy + Math.sin(angle) * tip;
    const bx = cx + Math.cos(angle) * base;
    const by = cy + Math.sin(angle) * base;
    const sx = -Math.sin(angle) * 5;
    const sy = Math.cos(angle) * 5;
    return `${px},${py} ${bx + sx},${by + sy} ${bx - sx},${by - sy}`;
  };

  const renderCard = (ray) => {
    const angle = ray.angle;
    const x = cx + Math.cos(angle) * labelRadius;
    const y = cy + Math.sin(angle) * labelRadius;
    const label = ray.side === 'low' ? ray.axis.low : ray.axis.high;
    // foreignObject wraps long user-edited labels without relying on fixed SVG text widths.
    return (
      <foreignObject
        key={`card-${ray.axis.id}-${ray.side}`}
        x={x - cardWidth / 2} y={y - cardHeight / 2}
        width={cardWidth} height={cardHeight}
        style={{ overflow: 'visible', pointerEvents: 'none' }}
      >
        <div xmlns="http://www.w3.org/1999/xhtml" style={{
          width: '100%', height: '100%', boxSizing: 'border-box',
          background: '#fbfbfa', border: '1px solid #d5dcde', borderRadius: 9,
          display: 'flex', flexDirection: 'column', justifyContent: 'center',
          alignItems: 'center', textAlign: 'center', padding: '6px 7px',
          fontFamily: 'Arial, sans-serif', overflow: 'hidden',
        }}>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 0.5, color: '#637179', textTransform: 'uppercase', marginBottom: 4 }}>
            {ray.axis.name}
          </div>
          <div style={{ fontSize: 11, fontWeight: 600, lineHeight: 1.15, color: '#27343b', overflowWrap: 'anywhere' }}>
            {label}
          </div>
        </div>
      </foreignObject>
    );
  };

  return (
    <main style={{ minHeight: '100vh', background: '#f4f3ef', color: '#252b30', fontFamily: 'Arial, sans-serif', padding: '30px 20px' }}>
      <style>{`
        .diagram-scroll { width: 100%; }
        @media (max-width: 700px) {
          .diagram-scroll:not(.diagram-present) { overflow-x: auto; overflow-y: hidden; -webkit-overflow-scrolling: touch; }
          .diagram-scroll:not(.diagram-present) > svg { width: 760px; max-width: none; }
          .diagram-scroll.diagram-present > svg { width: 100%; }
        }
      `}</style>
      <div style={{ maxWidth: presentationMode ? 1250 : 1400, margin: 'auto' }}>
        {!presentationMode && <header style={{ marginBottom: 25 }}>
          <div>
            <div style={{ fontSize: 11, letterSpacing: 2.5, color: '#75828a', fontWeight: 600 }}>POST-MUSICAL PERFORMER</div>
            <h1 style={{ fontSize: 30, margin: '9px 0 4px' }}>Diagram Builder</h1>
            <div style={{ fontSize: 11, letterSpacing: 2, color: '#75828a', fontWeight: 600 }}>PERFORMANCE RESEARCH TOOL</div>
            <p style={{ color: '#6d777d', margin: '13px 0 0' }}>Create, configure and explore performative diagrams.</p>
          </div>
          <details style={{ marginTop: 13, maxWidth: 850, fontSize: 13, color: '#52616a' }}>
            <summary style={{ cursor: 'pointer', display: 'inline-block', padding: '5px 0', color: '#526b7a', fontSize: 12, textDecoration: 'underline', textUnderlineOffset: 3 }}>
              About / How to use
            </summary>
            <div style={{ marginTop: 9, padding: '14px 17px', border: '1px solid #e1e6e7', borderRadius: 9, background: '#fafaf8', lineHeight: 1.65 }}>
              <p style={{ margin: '0 0 9px' }}><strong>About.</strong> The Post-Musical Performer Diagram Builder is a tool for exploring and discussing different perspectives on performance practice. It supports artistic reflection rather than prescribing a single interpretation.</p>
              <p style={{ margin: '0 0 9px' }}><strong>Build your diagram.</strong> Drag the points on the diagram or use the sliders to set the two poles of each axis independently. You can rename axes and poles to suit your research or practice.</p>
              <p style={{ margin: '0 0 9px' }}><strong>Work with profiles.</strong> Create multiple profiles to represent different perspectives, show or hide them, and compare their values. Add optional Notes to explain the context behind a profile.</p>
              <p style={{ margin: '0 0 9px' }}><strong>Save and share.</strong> Save a JSON file to preserve editable data, or export PNG, SVG, PDF or CSV. PDF can optionally include profile notes.</p>
              <p style={{ margin: 0, color: '#667780' }}><strong>Methodological note.</strong> Values from 0 to 100 represent positions assigned by the user to each pole. They do not constitute objective assessments of artistic quality or numerical measures of conceptual distance. Rather, they reflect subjective interpretations situated within a specific artistic context.</p>
            </div>
          </details>
        </header>}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: presentationMode ? 12 : 20, justifyContent: presentationMode ? 'flex-end' : 'flex-start' }}>
          {presentationMode ? <button type="button" onClick={() => setPresentationMode(false)} style={smallButton}>← Back to editing</button> : <>
          <button type="button" onClick={undo} disabled={!historyRef.current.past.length}
            title="Undo (Ctrl+Z / Cmd+Z)" style={{ ...historyButton, opacity: historyRef.current.past.length ? 1 : 0.35 }}>↶ Undo</button>
          <button type="button" onClick={redo} disabled={!historyRef.current.future.length}
            title="Redo (Ctrl+Shift+Z / Cmd+Shift+Z / Ctrl+Y)" style={{ ...historyButton, opacity: historyRef.current.future.length ? 1 : 0.35 }}>↷ Redo</button>
          <button type="button" onClick={() => setComparisonOpen(open => !open)} style={actionButton}>⇄ Compare profiles</button>
          <button onClick={saveDiagram} style={actionButton}>↓ Save diagram</button>
          <button onClick={openExport} style={actionButton}>↓ Export diagram (PNG / SVG / PDF / CSV)</button>
          <button onClick={() => fileInputRef.current?.click()} style={actionButton}>↑ Open diagram</button>
          <input ref={fileInputRef} type="file" accept=".json,application/json" onChange={openDiagram} style={{ display: 'none' }} />
          <button type="button" onClick={() => { setComparisonOpen(false); setPresentationMode(true); }}
            title="Show diagram in presentation mode" aria-label="Presentation mode"
            style={{ ...actionButton, marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, background: '#eaf1f5', borderColor: '#8faab9', color: '#34586b', boxShadow: '0 1px 3px rgba(52, 88, 107, 0.10)' }}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
              <rect x="3" y="3" width="18" height="13" rx="2" />
              <path d="M8 21h8M12 16v5M9 8l3 3-3-3" />
            </svg>
            Presentation mode
          </button>

          </>}
        </div>
        {exportOpen && <div role="dialog" aria-modal="true" aria-label="Export diagram" style={{ position: 'fixed', inset: 0, background: '#0008', zIndex: 100, display: 'flex', justifyContent: 'center', alignItems: 'center', padding: 18 }}>
          <div style={{ ...panelStyle, width: '100%', maxWidth: 450, maxHeight: '85vh', overflowY: 'auto' }}>
            <h2 style={{ marginTop: 0, fontSize: 21 }}>Export diagram</h2>
            <label style={labelStyle}>File format</label>
            <select value={exportFormat} onChange={event => setExportFormat(event.target.value)} style={fieldStyle}>
              <option value="png">PNG — high-resolution image</option>
              <option value="svg">SVG — editable vector image</option>
              <option value="pdf">PDF — print-ready document</option>
              <option value="csv">CSV — profile values (data)</option>
            </select>
            {exportFormat === 'csv' && <p style={{ fontSize: 12, color: '#64737b', margin: '9px 0' }}>Export the 0–100 values for each pole and selected profile as a spreadsheet-friendly table. Notes are not included; use JSON to preserve editable data or PDF to share notes.</p>}
            <h3 style={{ fontSize: 15, marginBottom: 8 }}>Profiles to include</h3>
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <button type="button" style={smallButton} onClick={() => setExportProfileIds(profiles.filter(p => p.visible).map(p => p.id))}>All visible</button>
              <button type="button" style={smallButton} onClick={() => setExportProfileIds(profiles.map(p => p.id))}>All profiles</button>
              <button type="button" style={smallButton} onClick={() => setExportProfileIds([])}>None</button>
            </div>
            {profiles.map(profile => <label key={profile.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 0', fontSize: 14 }}>
              <input type="checkbox" checked={exportProfileIds.includes(profile.id)} onChange={event => setExportProfileIds(current => event.target.checked ? [...current, profile.id] : current.filter(id => id !== profile.id))} />
              <span style={{ display: 'inline-block', width: 14, height: 14, borderRadius: 3, background: profile.color }} />
              {profile.name}{!profile.visible ? ' (hidden in editor)' : ''}
            </label>)}
            {exportFormat === 'pdf' && <label style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '9px 0', fontSize: 14 }}>
              <input type="checkbox" checked={exportIncludeNotes} onChange={event => setExportIncludeNotes(event.target.checked)} />
              Include profile notes (optional)
            </label>}
            <p style={{ fontSize: 12, color: '#64737b' }}>Only selected profiles appear in the exported file. Your saved data and visibility settings will not change.</p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button type="button" disabled={exportBusy} style={actionButton} onClick={() => setExportOpen(false)}>Cancel</button>
              <button type="button" disabled={!exportProfileIds.length || exportBusy} style={{ ...actionButton, background: '#354f60', color: '#fff', opacity: !exportProfileIds.length ? 0.5 : 1 }} onClick={exportDiagram}>{exportBusy ? 'Exporting…' : 'Download'}</button>
            </div>
          </div>
        </div>}
        {!presentationMode && comparisonOpen && <section style={{ ...panelStyle, marginBottom: 20 }} aria-label="Quantitative profile comparison">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>Quantitative comparison</h2>
            <button type="button" style={smallButton} onClick={() => setComparisonOpen(false)}>Close</button>
          </div>
          <p style={{ fontSize: 13, color: '#64737b' }}>Compare two profiles across all poles. Difference = Profile B − Profile A (points on the 0–100 scale). This view does not change your diagram.</p>
          {profiles.length < 2 ? <p style={{ fontSize: 13 }}>Add a second profile to enable comparison.</p> : <>
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 16 }}>
              <label style={{ flex: '1 1 200px', fontSize: 13, fontWeight: 600 }}>Profile A
                <select aria-label="Comparison profile A" style={{ ...fieldStyle, marginTop: 6 }} value={comparisonA.id}
                  onChange={event => {
                    const id = Number(event.target.value);
                    setComparisonAId(id);
                    if (id === comparisonB.id) setComparisonBId(profiles.find(p => p.id !== id)?.id ?? null);
                  }}>
                  {profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
              <label style={{ flex: '1 1 200px', fontSize: 13, fontWeight: 600 }}>Profile B
                <select aria-label="Comparison profile B" style={{ ...fieldStyle, marginTop: 6 }} value={comparisonB.id}
                  onChange={event => setComparisonBId(Number(event.target.value))}>
                  {profiles.filter(p => p.id !== comparisonA.id).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, textAlign: 'left' }}>
                <thead><tr style={{ background: '#f3f5f5' }}>
                  <th style={comparisonCell}>Axis / pole</th>
                  <th style={{ ...comparisonCell, textAlign: 'right' }}>A</th>
                  <th style={{ ...comparisonCell, textAlign: 'right' }}>B</th>
                  <th style={{ ...comparisonCell, textAlign: 'right' }}>B − A</th>
                </tr></thead>
                <tbody>{comparisonRows.map(row => <tr key={row.key}>
                  <td style={comparisonCell}><strong>{row.axis}</strong><div style={{ fontSize: 12, color: '#64737b', marginTop: 3 }}>{row.pole}</div></td>
                  <td style={{ ...comparisonCell, textAlign: 'right', color: comparisonA.color, fontWeight: 600 }}>{row.a}</td>
                  <td style={{ ...comparisonCell, textAlign: 'right', color: comparisonB.color, fontWeight: 600 }}>{row.b}</td>
                  <td style={{ ...comparisonCell, textAlign: 'right', fontWeight: 600, color: row.difference === 0 ? '#64737b' : '#354f60' }}>{row.difference > 0 ? '+' : ''}{row.difference}</td>
                </tr>)}</tbody>
              </table>
            </div>
            <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid #e6ebec' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#64737b', cursor: 'pointer' }}>
                <input type="checkbox" checked={showComparisonIndicator} onChange={event => setShowComparisonIndicator(event.target.checked)} />
                Show descriptive indicator (mean absolute difference)
              </label>
              {showComparisonIndicator && <div style={{ marginTop: 10, fontSize: 12, color: '#52616a', lineHeight: 1.6 }}>
                <strong>Mean absolute difference:</strong> {meanAbsoluteDifference.toFixed(1)} points across {comparisonRows.length} poles.
                <div style={{ color: '#718087', marginTop: 4 }}>
                  This is the average of the absolute numerical differences between the selected profiles, on the 0–100 scale. It is a descriptive indicator, not an objective measure of artistic or conceptual distance. Each pole remains independently interpretable.
                </div>
              </div>}
            </div>
          </>}
        </section>}
        {message && <p role="status" style={{ color: '#526b58', fontSize: 13 }}>{message}</p>}
        <div style={{ display: 'grid', gridTemplateColumns: presentationMode ? 'minmax(0, 1fr)' : 'repeat(auto-fit, minmax(min(100%, 520px), 1fr))', gap: 24, alignItems: 'start' }}>
          <section style={panelStyle}>
            {presentationMode ? <div style={{ textAlign: 'center', marginBottom: 10 }}><h1 style={{ margin: '4px 0', fontSize: 26 }}>{title}</h1><div style={{ fontSize: 14, color: '#64737b' }}>{centerLabel}</div></div> : <>
            <label style={labelStyle}>Diagram title</label>
            <input value={title} onChange={e => { recordEdit('diagram-title', true); setTitle(e.target.value); }} aria-label="Diagram title" style={{ ...fieldStyle, fontSize: 19, fontWeight: 600 }} />
            <label style={labelStyle}>Subject of analysis (centre of diagram)</label>
            <input value={centerLabel} onChange={e => { recordEdit('center-label', true); setCenterLabel(e.target.value); }} aria-label="Subject of analysis" style={fieldStyle} />
            </>}
            <div className={presentationMode ? 'diagram-scroll diagram-present' : 'diagram-scroll'} aria-label="Diagram canvas">
            <svg ref={svgRef} viewBox="0 0 1000 1000" width="100%"
              role="img" aria-label="Diagram with six complete axes and twelve independently draggable poles"
              style={{ touchAction: presentationMode ? 'auto' : 'pan-x pan-y', pointerEvents: presentationMode ? 'none' : 'auto', display: 'block', marginTop: presentationMode ? 0 : 10, maxHeight: presentationMode ? 'min(78vh, 1050px)' : undefined }}
              onPointerMove={handlePointerMove} onPointerUp={stopDragging}
              onPointerCancel={stopDragging} onLostPointerCapture={stopDragging}>
              {[25, 50, 75, 100].map(level => (
                <circle key={level} cx={cx} cy={cy} r={radius * level / 100}
                  fill="none" stroke="#e1e6e7" strokeWidth="1.5" />
              ))}
              {axes.map((axis, index) => {
                // Each half-axis reaches the near edge of its own label card.
                // Traditional = dashed; expanded = continuous.
                const lineToCard = (side) => {
                  const angle = angleFor(index, side);
                  const cos = Math.cos(angle);
                  const sin = Math.sin(angle);
                  const halfWidth = cardWidth / 2;
                  const halfHeight = cardHeight / 2;
                  const inset = Math.min(
                    Math.abs(cos) < 0.000001 ? Infinity : halfWidth / Math.abs(cos),
                    Math.abs(sin) < 0.000001 ? Infinity : halfHeight / Math.abs(sin)
                  );
                  const distance = labelRadius - inset - 2;
                  return (
                    <line
                      key={`${axis.id}-${side}`}
                      x1={cx} y1={cy}
                      x2={cx + cos * distance}
                      y2={cy + sin * distance}
                      stroke="#b8c2c6"
                      strokeWidth="1.8"
                      strokeDasharray={side === 'low' ? '6 6' : undefined}
                      pointerEvents="none"
                    />
                  );
                };
                return <g key={`axis-${axis.id}`}>
                  {lineToCard('low')}
                  {lineToCard('high')}
                  {showArrows && <>
                    <polygon points={arrowShape(index, 'high')} fill="#78878d" />
                    <polygon points={arrowShape(index, 'low')} fill="#78878d" />
                  </>}
                </g>;
              })}
              {profiles.filter(profile => profile.visible).map(profile => (
                <path data-profile-shape="true" key={`profile-shape-${profile.id}`}
                  d={smoothPath(rays.map(ray => position(ray.index, ray.side, valueFor(profile, ray))))}
                  fill={profile.color} fillOpacity="0.22" stroke={profile.color} strokeWidth={profile.id === activeProfileId ? 4 : 3}
                  strokeLinejoin="round" pointerEvents="none" />
              ))}
              {activeProfile?.visible && rays.map(ray => {
                const [x, y] = position(ray.index, ray.side, valueFor(activeProfile, ray));
                return <g key={`point-${ray.axis.id}-${ray.side}`}>
                  <circle cx={x} cy={y} r="9" fill={activeColor} stroke="white" strokeWidth="3" pointerEvents="none" />
                  <circle data-drag-handle="true" cx={x} cy={y} r="23"
                    fill="transparent" stroke="none"
                    style={{ cursor: activeProfile.locked ? 'default' : 'grab', touchAction: 'none' }}
                    onPointerDown={event => startDragging(event, ray.axis.id, ray.side)}
                    aria-label={`Move ${activeProfile.name}: ${ray.axis.name}: ${ray.side === 'low' ? ray.axis.low : ray.axis.high}`} />
                </g>;
              })}
              <circle data-diagram-centre="true" cx={cx} cy={cy} r="5" fill="#34444d" pointerEvents="none" />
              <text x={cx} y={cy + 27} textAnchor="middle" fontSize="15" fill="#52616a" pointerEvents="none">{centerLabel}</text>
              {rays.map(renderCard)}
            </svg>
            </div>
            {!presentationMode && <><div style={{ textAlign: 'center', color: '#64737b', fontSize: 13, marginTop: 4 }}>
              Editing: {activeProfile?.name}{!activeProfile?.visible ? ' (hidden)' : ''}
            </div>
            <p style={{ textAlign: 'center', color: '#899398', fontSize: 12 }}>Select an unlocked visible profile to drag its 12 points independently. Hidden and locked profiles keep their values.</p></>}
          </section>
          {!presentationMode && <section style={panelStyle}>
            <h2 style={{ fontSize: 19, marginTop: 0 }}>Profiles / Layers</h2>
            <p style={{ fontSize: 12, color: '#64737b' }}>Select a profile to edit its points and sliders. Untick to hide it without deleting its data.</p>
            {profiles.map(profile => (
              <div key={profile.id} style={{ border: profile.id === activeProfileId ? '2px solid #8da7b4' : '1px solid #e1e6e7', borderRadius: 9, padding: 10, marginBottom: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <input type="radio" name="active-profile" checked={profile.id === activeProfileId}
                    onChange={() => { recordEdit('select-profile'); setActiveProfileId(profile.id); dragging.current = null; }}
                    aria-label={`Edit ${profile.name}`} />
                  <input type="checkbox" checked={profile.visible}
                    onChange={event => updateProfile(profile.id, { visible: event.target.checked })}
                    aria-label={`Show ${profile.name}`} title="Show / hide" />
                  <input type="color" value={profile.color}
                    onChange={event => updateProfile(profile.id, { color: event.target.value })}
                    aria-label={`Colour for ${profile.name}`} style={{ width: 35, height: 30 }} />
                  <input value={profile.name} onChange={event => updateProfile(profile.id, { name: event.target.value })}
                    aria-label={`Name for profile ${profile.id}`} style={{ ...fieldStyle, flex: '1 1 150px', width: 'auto' }} />
                  {profile.locked && <span role="img" aria-label="Profile locked" title="Profile locked" style={{ fontSize: 13, color: '#7a878d' }}>🔒</span>}
                </div>
                <details style={{ marginTop: 5 }}>
                  <summary style={{ cursor: 'pointer', color: '#66757b', fontSize: 12, fontWeight: 500, padding: '3px 0', userSelect: 'none' }}>
                    Notes{profile.notes?.trim() ? ' · added' : ' · optional'}
                  </summary>
                  <textarea id={`profile-notes-${profile.id}`} rows={3}
                    aria-label={`Notes for ${profile.name}`}
                    value={profile.notes ?? ''}
                    onChange={event => updateProfile(profile.id, { notes: event.target.value })}
                    placeholder="Describe your perspective, artistic context, or reasons for choosing these values…"
                    style={{ ...fieldStyle, marginTop: 7, fontSize: 12, lineHeight: 1.45, resize: 'vertical' }} />
                </details>
                <details style={{ marginTop: 3 }}>
                  <summary style={{ cursor: 'pointer', color: '#8a969b', fontSize: 11, padding: '3px 0', userSelect: 'none' }}>More options</summary>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, margin: '5px 0 2px', fontSize: 12, color: '#66757b', cursor: 'pointer' }} title="Prevent accidental changes to this profile's values">
                    <input type="checkbox" checked={profile.locked === true}
                      onChange={event => { if (event.target.checked) dragging.current = null; updateProfile(profile.id, { locked: event.target.checked }); }}
                      aria-label={`Lock values for ${profile.name}`} style={{ width: 13, height: 13, margin: 0 }} />
                    Lock profile
                  </label>
                </details>
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <button type="button" onClick={() => duplicateProfile(profile.id)} style={smallButton}>Duplicate</button>
                  <button type="button" onClick={() => removeProfile(profile.id)} disabled={profiles.length <= 1}
                    style={{ ...smallButton, color: '#a14c4c', opacity: profiles.length <= 1 ? 0.4 : 1 }}>Remove</button>
                </div>
              </div>
            ))}
            <button type="button" onClick={addProfile} style={{ ...actionButton, width: '100%', marginBottom: 18 }}>+ Add profile</button>
            <h2 style={{ fontSize: 19 }}>Diagram settings</h2>
            <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 13, margin: '16px 0', color: '#52616a' }}>
              <input type="checkbox" checked={showArrows} onChange={e => { recordEdit('show-arrows'); setShowArrows(e.target.checked); }} />
              Show arrows at axis ends
            </label>
            <h3 style={{ fontSize: 15 }}>Axes ({axes.length})</h3>
            {axes.map((axis, index) => <div key={axis.id} style={{ borderTop: '1px solid #e9ecec', padding: '16px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <strong style={{ fontSize: 14 }}>{index + 1}. {axis.name}</strong>
                <button onClick={() => removeAxis(axis.id)} disabled={axes.length <= 3}
                  style={{ border: 0, background: '#f5eeee', color: '#a14c4c', borderRadius: 6, padding: '5px 9px', cursor: 'pointer', opacity: axes.length <= 3 ? 0.4 : 1 }}>Remove</button>
              </div>
              <label style={labelStyle}>Axis name</label>
              <input value={axis.name} onChange={e => updateAxis(axis.id, 'name', e.target.value)} style={fieldStyle} />
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12, marginTop: 10 }}>
                <div>
                  <label style={labelStyle}>Traditional pole</label>
                  <textarea rows={2} value={axis.low} onChange={e => updateAxis(axis.id, 'low', e.target.value)} style={{ ...fieldStyle, resize: 'vertical' }} />
                  <div style={valueStyle}><span>Intensity</span><strong>{activeProfile?.values?.[axis.id]?.lowValue ?? 50}/100</strong></div>
                  <input type="range" min="0" max="100" value={activeProfile?.values?.[axis.id]?.lowValue ?? 50}
                    disabled={activeProfile?.locked === true}
                    onChange={e => updateValue(activeProfile.id, axis.id, 'low', Number(e.target.value))}
                    aria-label={`${axis.name} traditional pole intensity`} style={{ width: '100%', accentColor: activeColor }} />
                </div>
                <div>
                  <label style={labelStyle}>Expanded pole</label>
                  <textarea rows={2} value={axis.high} onChange={e => updateAxis(axis.id, 'high', e.target.value)} style={{ ...fieldStyle, resize: 'vertical' }} />
                  <div style={valueStyle}><span>Intensity</span><strong>{activeProfile?.values?.[axis.id]?.highValue ?? 50}/100</strong></div>
                  <input type="range" min="0" max="100" value={activeProfile?.values?.[axis.id]?.highValue ?? 50}
                    disabled={activeProfile?.locked === true}
                    onChange={e => updateValue(activeProfile.id, axis.id, 'high', Number(e.target.value))}
                    aria-label={`${axis.name} expanded pole intensity`} style={{ width: '100%', accentColor: activeColor }} />
                </div>
              </div>
            </div>)}
            <button onClick={addAxis} style={{ ...actionButton, width: '100%', marginTop: 10 }}>+ Add axis</button>
          </section>}
        </div>
        {!presentationMode && <footer style={{ textAlign: 'center', color: '#899398', fontSize: 12, marginTop: 30 }}>
          Post-Musical Performer · Diagram Builder · Early prototype
        </footer>}
      </div>
    </main>
  );
}

const panelStyle = { background: '#fff', borderRadius: 16, padding: 20, boxShadow: '0 3px 16px #0000000a' };
const comparisonCell = { padding: '10px 12px', borderBottom: '1px solid #e6ebec', verticalAlign: 'top' };
const historyButton = { padding: '7px 10px', border: '1px solid #e1e5e6', background: 'transparent', borderRadius: 6, cursor: 'pointer', fontWeight: 400, fontSize: 12, color: '#78868d' };
const actionButton = { padding: '11px 17px', border: '1px solid #aebdc3', background: '#fff', borderRadius: 8, cursor: 'pointer', fontWeight: 600, color: '#35434a' };
const labelStyle = { display: 'block', fontSize: 12, fontWeight: 600, color: '#65747b', marginTop: 13, marginBottom: 6 };
const fieldStyle = { width: '100%', boxSizing: 'border-box', padding: 9, border: '1px solid #dce2e4', borderRadius: 6, fontSize: 12, color: '#35434a', fontFamily: 'Arial, sans-serif' };
const valueStyle = { display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#65747b', marginTop: 10 };
const smallButton = { border: '1px solid #d5dcde', background: '#fff', borderRadius: 6, padding: '6px 10px', cursor: 'pointer', fontSize: 12 };

export default App;
