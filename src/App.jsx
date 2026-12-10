import React, { useRef, useState } from 'react';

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
const initialProfiles = [{ id: 1, name: 'My perspective', color: palette[0], visible: true, values: makeValues(initialAxes) }];

function App() {
  const [axes, setAxes] = useState(initialAxes);
  const [title, setTitle] = useState('Post-Musical Performer');
  const [profiles, setProfiles] = useState(initialProfiles);
  const [activeProfileId, setActiveProfileId] = useState(1);
  const [centerLabel, setCenterLabel] = useState('Subject of analysis');
  const [showArrows, setShowArrows] = useState(false);
  const [message, setMessage] = useState('');
  const fileInputRef = useRef(null);
  const svgRef = useRef(null);
  const dragging = useRef(null);
  const activeProfile = profiles.find(p => p.id === activeProfileId) ?? profiles[0];
  const activeColor = activeProfile?.color ?? palette[0];
  const updateProfile = (id, patch) => {
    setProfiles(current => current.map(profile => profile.id === id ? { ...profile, ...patch } : profile));
    setMessage('');
  };
  const updateValue = (profileId, axisId, side, value) => {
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
    const id = Math.max(0, ...profiles.map(p => p.id)) + 1;
    setProfiles(current => [...current, {
      id, name: `Profile ${current.length + 1}`, color: palette[(current.length) % palette.length],
      visible: true, values: makeValues(axes),
    }]);
    setActiveProfileId(id);
    setMessage('');
  };
  const duplicateProfile = (id) => {
    const source = profiles.find(p => p.id === id);
    if (!source) return;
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
    setAxes(current => current.map(axis => axis.id === id ? { ...axis, [field]: value } : axis));
    setMessage('');
  };

  const startDragging = (event, id, side) => {
    event.preventDefault();
    if (!activeProfile?.visible) return;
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
    setAxes(current => current.filter(axis => axis.id !== id));
    setProfiles(current => current.map(profile => {
      const values = { ...profile.values };
      delete values[id];
      return { ...profile, values };
    }));
    setMessage('');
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
          values: makeValues(importedAxes),
        }];
      }
      setAxes(importedAxes);
      setProfiles(importedProfiles);
      setActiveProfileId(importedProfiles[0].id);
      setTitle(typeof diagram.title === 'string' ? diagram.title : 'Post-Musical Performer');
      setCenterLabel(typeof diagram.centerLabel === 'string' ? diagram.centerLabel : 'Subject of analysis');
      setShowArrows(diagram.showArrows === true);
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
      <div style={{ maxWidth: 1400, margin: 'auto' }}>
        <header style={{ marginBottom: 25 }}>
          <div style={{ fontSize: 12, letterSpacing: 3, color: '#75828a' }}>PERFORMANCE RESEARCH TOOL</div>
          <h1 style={{ fontSize: 30, margin: '9px 0' }}>Diagram Builder</h1>
          <p style={{ color: '#6d777d', margin: 0 }}>Create, configure and explore performative diagrams.</p>
        </header>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 20 }}>
          <button onClick={saveDiagram} style={actionButton}>↓ Save diagram</button>
          <button onClick={() => fileInputRef.current?.click()} style={actionButton}>↑ Open diagram</button>
          <input ref={fileInputRef} type="file" accept=".json,application/json" onChange={openDiagram} style={{ display: 'none' }} />
        </div>
        {message && <p role="status" style={{ color: '#526b58', fontSize: 13 }}>{message}</p>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 520px), 1fr))', gap: 24, alignItems: 'start' }}>
          <section style={panelStyle}>
            <label style={labelStyle}>Diagram title</label>
            <input value={title} onChange={e => setTitle(e.target.value)} aria-label="Diagram title" style={{ ...fieldStyle, fontSize: 19, fontWeight: 600 }} />
            <label style={labelStyle}>Subject of analysis (centre of diagram)</label>
            <input value={centerLabel} onChange={e => setCenterLabel(e.target.value)} aria-label="Subject of analysis" style={fieldStyle} />
            <svg ref={svgRef} viewBox="0 0 1000 1000" width="100%"
              role="img" aria-label="Diagram with six complete axes and twelve independently draggable poles"
              style={{ touchAction: 'none', display: 'block', marginTop: 10 }}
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
                <path key={`profile-shape-${profile.id}`}
                  d={smoothPath(rays.map(ray => position(ray.index, ray.side, valueFor(profile, ray))))}
                  fill={profile.color} fillOpacity="0.22" stroke={profile.color} strokeWidth={profile.id === activeProfileId ? 4 : 3}
                  strokeLinejoin="round" pointerEvents="none" />
              ))}
              {activeProfile?.visible && rays.map(ray => {
                const [x, y] = position(ray.index, ray.side, valueFor(activeProfile, ray));
                return <circle key={`point-${ray.axis.id}-${ray.side}`}
                  cx={x} cy={y} r="9" fill={activeColor} stroke="white" strokeWidth="3"
                  style={{ cursor: 'grab', touchAction: 'none' }}
                  onPointerDown={event => startDragging(event, ray.axis.id, ray.side)}
                  aria-label={`Move ${activeProfile.name}: ${ray.axis.name}: ${ray.side === 'low' ? ray.axis.low : ray.axis.high}`} />;
              })}
              <circle cx={cx} cy={cy} r="5" fill="#34444d" pointerEvents="none" />
              <text x={cx} y={cy + 27} textAnchor="middle" fontSize="15" fill="#52616a" pointerEvents="none">{centerLabel}</text>
              {rays.map(renderCard)}
            </svg>
            <div style={{ textAlign: 'center', color: '#64737b', fontSize: 13, marginTop: 4 }}>
              Editing: {activeProfile?.name}{!activeProfile?.visible ? ' (hidden)' : ''}
            </div>
            <p style={{ textAlign: 'center', color: '#899398', fontSize: 12 }}>Select a visible profile to drag its 12 points independently. Hidden profiles keep their values.</p>
          </section>
          <section style={panelStyle}>
            <h2 style={{ fontSize: 19, marginTop: 0 }}>Profiles / Layers</h2>
            <p style={{ fontSize: 12, color: '#64737b' }}>Select a profile to edit its points and sliders. Untick to hide it without deleting its data.</p>
            {profiles.map(profile => (
              <div key={profile.id} style={{ border: profile.id === activeProfileId ? '2px solid #8da7b4' : '1px solid #e1e6e7', borderRadius: 9, padding: 10, marginBottom: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <input type="radio" name="active-profile" checked={profile.id === activeProfileId}
                    onChange={() => { setActiveProfileId(profile.id); dragging.current = null; }}
                    aria-label={`Edit ${profile.name}`} />
                  <input type="checkbox" checked={profile.visible}
                    onChange={event => updateProfile(profile.id, { visible: event.target.checked })}
                    aria-label={`Show ${profile.name}`} title="Show / hide" />
                  <input type="color" value={profile.color}
                    onChange={event => updateProfile(profile.id, { color: event.target.value })}
                    aria-label={`Colour for ${profile.name}`} style={{ width: 35, height: 30 }} />
                  <input value={profile.name} onChange={event => updateProfile(profile.id, { name: event.target.value })}
                    aria-label={`Name for profile ${profile.id}`} style={{ ...fieldStyle, flex: '1 1 150px', width: 'auto' }} />
                </div>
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
              <input type="checkbox" checked={showArrows} onChange={e => setShowArrows(e.target.checked)} />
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
                    onChange={e => updateValue(activeProfile.id, axis.id, 'low', Number(e.target.value))}
                    aria-label={`${axis.name} traditional pole intensity`} style={{ width: '100%', accentColor: activeColor }} />
                </div>
                <div>
                  <label style={labelStyle}>Expanded pole</label>
                  <textarea rows={2} value={axis.high} onChange={e => updateAxis(axis.id, 'high', e.target.value)} style={{ ...fieldStyle, resize: 'vertical' }} />
                  <div style={valueStyle}><span>Intensity</span><strong>{activeProfile?.values?.[axis.id]?.highValue ?? 50}/100</strong></div>
                  <input type="range" min="0" max="100" value={activeProfile?.values?.[axis.id]?.highValue ?? 50}
                    onChange={e => updateValue(activeProfile.id, axis.id, 'high', Number(e.target.value))}
                    aria-label={`${axis.name} expanded pole intensity`} style={{ width: '100%', accentColor: activeColor }} />
                </div>
              </div>
            </div>)}
            <button onClick={addAxis} style={{ ...actionButton, width: '100%', marginTop: 10 }}>+ Add axis</button>
          </section>
        </div>
        <footer style={{ textAlign: 'center', color: '#899398', fontSize: 12, marginTop: 30 }}>
          Post-Musical Performer · Diagram Builder · Early prototype
        </footer>
      </div>
    </main>
  );
}

const panelStyle = { background: '#fff', borderRadius: 16, padding: 20, boxShadow: '0 3px 16px #0000000a' };
const actionButton = { padding: '11px 17px', border: '1px solid #aebdc3', background: '#fff', borderRadius: 8, cursor: 'pointer', fontWeight: 600, color: '#35434a' };
const labelStyle = { display: 'block', fontSize: 12, fontWeight: 600, color: '#65747b', marginTop: 13, marginBottom: 6 };
const fieldStyle = { width: '100%', boxSizing: 'border-box', padding: 9, border: '1px solid #dce2e4', borderRadius: 6, fontSize: 12, color: '#35434a', fontFamily: 'Arial, sans-serif' };
const valueStyle = { display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#65747b', marginTop: 10 };
const smallButton = { border: '1px solid #d5dcde', background: '#fff', borderRadius: 6, padding: '6px 10px', cursor: 'pointer', fontSize: 12 };

export default App;
