import React, { useRef, useState } from 'react';

const initialAxes = [
  { id: 1, name: 'Mediality', low: 'Acoustic sound', high: 'Multimedia', value: 75 },
  { id: 2, name: 'Agency', low: 'Reproduction', high: 'Co-creation', value: 65 },
  { id: 3, name: 'Performer role', low: 'Interpreter', high: 'Material source', value: 55 },
  { id: 4, name: 'Temporal involvement', low: 'Live event', high: 'Post-analysis', value: 70 },
  { id: 5, name: 'Work', low: 'Fixed work', high: 'Open experimentation', value: 80 },
  { id: 6, name: 'Hybridisation', low: 'Instrumental', high: 'Digital / physical', value: 60 },
];

const fieldStyle = {
  width: '100%', boxSizing: 'border-box', padding: 10,
  border: '1px solid #dce2e4', borderRadius: 7, fontSize: 13, color: '#35434a',
};
const labelStyle = { display: 'block', fontSize: 12, fontWeight: 600, color: '#65747b', margin: '13px 0 6px' };
const buttonStyle = { padding: '11px 17px', border: '1px solid #aebdc3', background: '#fff', borderRadius: 8, cursor: 'pointer', fontWeight: 600, color: '#35434a' };

function App() {
  const [axes, setAxes] = useState(initialAxes);
  const [title, setTitle] = useState('Post-Musical Performer');
  const [profileName, setProfileName] = useState('My perspective');
  const [centerLabel, setCenterLabel] = useState('Subject of analysis');
  const [color, setColor] = useState('#5689A6');
  const [showArrows, setShowArrows] = useState(false);
  const [message, setMessage] = useState('');
  const fileInputRef = useRef(null);
  const svgRef = useRef(null);
  const draggingAxisId = useRef(null);

  const cx = 550;
  const cy = 550;
  const radius = 280;
  const cardDistance = 411;
  const cardWidth = 184;
  const cardHeight = 76;

  // Each of the six axes is a complete diameter. The two poles face opposite directions.
  const angleFor = (index) => -Math.PI / 2 + Math.PI * index / axes.length;
  const position = (index, distance) => {
    const angle = angleFor(index);
    return [cx + Math.cos(angle) * distance, cy + Math.sin(angle) * distance];
  };
  const valuePosition = (index, value) => position(index, radius * (value - 50) / 50);

  // Twelve contour points: one at each pole of the six dimensions.
  const contourPoints = () => {
    const points = [];
    axes.forEach((axis, index) => {
      points.push({ angle: angleFor(index), xy: position(index, radius * axis.value / 100) });
      points.push({ angle: angleFor(index) + Math.PI, xy: position(index, -radius * (100 - axis.value) / 100) });
    });
    return points.sort((a, b) => a.angle - b.angle).map(p => p.xy);
  };
  const smoothPath = (points) => {
    if (points.length < 3) return '';
    const tension = 0.8;
    let path = `M ${points[0][0]} ${points[0][1]}`;
    for (let i = 0; i < points.length; i++) {
      const previous = points[(i - 1 + points.length) % points.length];
      const current = points[i];
      const next = points[(i + 1) % points.length];
      const after = points[(i + 2) % points.length];
      const a = current.map((v, k) => v + (next[k] - previous[k]) * tension / 6);
      const b = next.map((v, k) => v - (after[k] - current[k]) * tension / 6);
      path += ` C ${a[0]} ${a[1]}, ${b[0]} ${b[1]}, ${next[0]} ${next[1]}`;
    }
    return path + ' Z';
  };

  const updateAxis = (id, field, value) => {
    setAxes(current => current.map(a => a.id === id ? { ...a, [field]: value } : a));
    setMessage('');
  };
  const startDragging = (event, id) => {
    event.preventDefault();
    draggingAxisId.current = id;
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* optional */ }
  };
  const handlePointerMove = (event) => {
    if (draggingAxisId.current === null || !svgRef.current) return;
    const svg = svgRef.current;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const p = svg.createSVGPoint();
    p.x = event.clientX;
    p.y = event.clientY;
    const local = p.matrixTransform(matrix.inverse());
    const index = axes.findIndex(a => a.id === draggingAxisId.current);
    if (index < 0) return;
    const angle = angleFor(index);
    const projection = (local.x - cx) * Math.cos(angle) + (local.y - cy) * Math.sin(angle);
    const value = Math.max(0, Math.min(100, Math.round(50 + 50 * projection / radius)));
    updateAxis(draggingAxisId.current, 'value', value);
  };
  const stopDragging = () => { draggingAxisId.current = null; };
  const addAxis = () => {
    const id = Math.max(0, ...axes.map(a => a.id)) + 1;
    setAxes(current => [...current, { id, name: `New axis ${current.length + 1}`, low: 'Low pole', high: 'High pole', value: 50 }]);
    setMessage('');
  };
  const removeAxis = (id) => {
    if (axes.length <= 3) return;
    setAxes(current => current.filter(a => a.id !== id));
    setMessage('');
  };
  const saveDiagram = () => {
    const diagram = { format: 'Post-Musical Performer Diagram', version: 5, title, profileName, centerLabel, color, showArrows, axes };
    const blob = new Blob([JSON.stringify(diagram, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(profileName || 'my-diagram').trim().replace(/[^a-z0-9-_]/gi, '-')}.json`;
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
      if (!Array.isArray(diagram.axes) || diagram.axes.length < 3 || !diagram.axes.every(a =>
        typeof a.name === 'string' && typeof a.low === 'string' &&
        typeof a.high === 'string' && Number.isFinite(Number(a.value))
      )) throw new Error('Invalid diagram');
      setAxes(diagram.axes.map((a, i) => ({ ...a, id: a.id ?? i + 1, value: Math.max(0, Math.min(100, Number(a.value))) })));
      setTitle(typeof diagram.title === 'string' ? diagram.title : 'Post-Musical Performer');
      setProfileName(typeof diagram.profileName === 'string' ? diagram.profileName : 'My perspective');
      setCenterLabel(typeof diagram.centerLabel === 'string' ? diagram.centerLabel : 'Subject of analysis');
      setColor(/^#[0-9a-f]{6}$/i.test(diagram.color) ? diagram.color : '#5689A6');
      setShowArrows(diagram.showArrows === true);
      setMessage('Diagram opened successfully.');
    } catch {
      setMessage('Could not open this file. Please select a valid diagram JSON file.');
    }
    event.target.value = '';
  };

  const arrowPoints = (index, side) => {
    const angle = angleFor(index) + (side === 'low' ? Math.PI : 0);
    const [x, y] = position(index, side === 'low' ? -radius : radius);
    const tip = [x + Math.cos(angle) * 9, y + Math.sin(angle) * 9];
    const base = [x - Math.cos(angle) * 7, y - Math.sin(angle) * 7];
    const normal = [-Math.sin(angle) * 5, Math.cos(angle) * 5];
    return `${tip.join(',')} ${base[0] + normal[0]},${base[1] + normal[1]} ${base[0] - normal[0]},${base[1] - normal[1]}`;
  };

  const renderCard = (axis, index, side) => {
    const [x, y] = position(index, side === 'high' ? cardDistance : -cardDistance);
    const text = side === 'high' ? axis.high : axis.low;
    const lines = text.length > 26 ? text.match(/.{1,24}(?:\s|$)/g)?.map(s => s.trim()) || [text] : [text];
    return (
      <g key={`${axis.id}-${side}`}>
        <rect x={x - cardWidth / 2} y={y - cardHeight / 2} width={cardWidth} height={cardHeight}
          rx="10" fill="#fafbfb" stroke="#d5dcdf" strokeWidth="1.5" />
        <text x={x} y={y - 15} textAnchor="middle" fontSize="12" fontWeight="700"
          letterSpacing="0.8" fill="#65747b">{axis.name.toUpperCase()}</text>
        <text x={x} y={y + (lines.length > 1 ? 2 : 11)} textAnchor="middle"
          fontSize="15" fontWeight="600" fill="#2e404a">
          {lines.slice(0, 3).map((line, i) => <tspan key={i} x={x} dy={i === 0 ? 0 : 17}>{line}</tspan>)}
        </text>
      </g>
    );
  };

  return (
    <main style={{ minHeight: '100vh', background: '#f4f3ef', color: '#252b30', fontFamily: 'Arial, sans-serif', padding: '30px 16px' }}>
      <div style={{ maxWidth: 1150, margin: 'auto' }}>
        <header style={{ marginBottom: 26 }}>
          <div style={{ fontSize: 12, letterSpacing: 3, color: '#75828a' }}>PERFORMANCE RESEARCH TOOL</div>
          <h1 style={{ fontSize: 30, margin: '9px 0' }}>Diagram Builder</h1>
          <p style={{ color: '#6d777d', margin: 0 }}>Create, configure and explore performative diagrams.</p>
        </header>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
          <button onClick={saveDiagram} style={buttonStyle}>↓ Save diagram</button>
          <button onClick={() => fileInputRef.current?.click()} style={buttonStyle}>↑ Open diagram</button>
          <input ref={fileInputRef} type="file" accept=".json,application/json" onChange={openDiagram} style={{ display: 'none' }} />
        </div>
        {message && <p role="status" style={{ color: '#526b58', fontSize: 13 }}>{message}</p>}
        <section style={{ background: '#fff', borderRadius: 16, padding: 20, boxShadow: '0 3px 16px #0000000a', marginBottom: 24 }}>
          <label style={labelStyle}>Diagram title</label>
          <input value={title} onChange={e => setTitle(e.target.value)} aria-label="Diagram title" style={{ ...fieldStyle, fontSize: 20, fontWeight: 600 }} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
            <div><label style={labelStyle}>Profile / Perspective</label>
              <input value={profileName} onChange={e => setProfileName(e.target.value)} aria-label="Profile or perspective" style={fieldStyle} /></div>
            <div><label style={labelStyle}>Subject of analysis (centre of diagram)</label>
              <input value={centerLabel} onChange={e => setCenterLabel(e.target.value)} aria-label="Subject of analysis" style={fieldStyle} /></div>
          </div>
          <svg ref={svgRef} viewBox="0 0 1100 1100" width="100%" role="img"
            aria-label="Six complete axes with two opposite poles each. Drag points to adjust values."
            style={{ display: 'block', maxWidth: 1000, margin: '10px auto 0', touchAction: 'none' }}
            onPointerMove={handlePointerMove} onPointerUp={stopDragging}
            onPointerCancel={stopDragging} onLostPointerCapture={stopDragging}>
            {[25, 50, 75, 100].map(level => (
              <circle key={level} cx={cx} cy={cy} r={radius * level / 100}
                fill="none" stroke="#e1e6e8" strokeWidth="1.4" />
            ))}
            {axes.map((axis, index) => {
              const [x1, y1] = position(index, -radius);
              const [x2, y2] = position(index, radius);
              return <g key={axis.id}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#b9c2c5" strokeWidth="1.5" />
                {showArrows && <>
                  <polygon points={arrowPoints(index, 'high')} fill="#718087" />
                  <polygon points={arrowPoints(index, 'low')} fill="#718087" />
                </>}
              </g>;
            })}
            <path d={smoothPath(contourPoints())} fill={color} fillOpacity="0.30"
              stroke={color} strokeWidth="3.5" strokeLinejoin="round" />
            {axes.map((axis, index) => {
              const [x, y] = valuePosition(index, axis.value);
              return <circle key={axis.id} cx={x} cy={y} r="11" fill={color} stroke="#fff"
                strokeWidth="3" style={{ cursor: 'grab', touchAction: 'none' }}
                onPointerDown={event => startDragging(event, axis.id)}
                aria-label={`Move ${axis.name} point`} />;
            })}
            <circle cx={cx} cy={cy} r="5" fill="#34444d" />
            <text x={cx} y={cy + 29} textAnchor="middle" fontSize="16" fill="#52616a">{centerLabel}</text>
            {axes.map((axis, index) => <g key={axis.id}>
              {renderCard(axis, index, 'high')}
              {renderCard(axis, index, 'low')}
            </g>)}
          </svg>
          <div style={{ textAlign: 'center', color: '#7c878c', fontSize: 13 }}>{profileName}</div>
          <p style={{ textAlign: 'center', color: '#899398', fontSize: 12, marginBottom: 0 }}>
            Drag a point between the two opposite poles of its axis (0–100).
          </p>
        </section>
        <section style={{ background: '#fff', borderRadius: 16, padding: 22, boxShadow: '0 3px 16px #0000000a' }}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>Diagram settings</h2>
          <label style={labelStyle}>Profile colour</label>
          <input type="color" value={color} onChange={e => setColor(e.target.value)} style={{ width: 55, height: 35 }} />
          <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 13, color: '#52616a', margin: '17px 0' }}>
            <input type="checkbox" checked={showArrows} onChange={e => setShowArrows(e.target.checked)} style={{ accentColor: color }} />
            Show arrows at axis ends
          </label>
          <h3 style={{ fontSize: 15 }}>Axes ({axes.length})</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(285px, 1fr))', gap: 14 }}>
            {axes.map((axis, index) => <div key={axis.id} style={{ border: '1px solid #e9ecec', borderRadius: 10, padding: 15 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 14 }}>{index + 1}. {axis.name}</strong>
                <button onClick={() => removeAxis(axis.id)} disabled={axes.length <= 3}
                  style={{ border: 0, background: '#f5eeee', color: '#a14c4c', borderRadius: 6,
                    padding: '5px 9px', cursor: axes.length <= 3 ? 'not-allowed' : 'pointer', opacity: axes.length <= 3 ? 0.4 : 1 }}>Remove</button>
              </div>
              <label style={labelStyle}>Axis name</label>
              <input value={axis.name} onChange={e => updateAxis(axis.id, 'name', e.target.value)} style={fieldStyle} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div><label style={labelStyle}>Pole at 0</label>
                  <input value={axis.low} onChange={e => updateAxis(axis.id, 'low', e.target.value)} style={fieldStyle} /></div>
                <div><label style={labelStyle}>Pole at 100</label>
                  <input value={axis.high} onChange={e => updateAxis(axis.id, 'high', e.target.value)} style={fieldStyle} /></div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#65747b', marginTop: 13 }}>
                <span>0</span><strong>{axis.value}/100</strong><span>100</span>
              </div>
              <input type="range" min="0" max="100" value={axis.value}
                onChange={e => updateAxis(axis.id, 'value', Number(e.target.value))}
                aria-label={`${axis.name} value`} style={{ width: '100%', accentColor: color }} />
            </div>)}
          </div>
          <button onClick={addAxis} style={{ ...buttonStyle, width: '100%', marginTop: 18 }}>+ Add axis</button>
        </section>
        <footer style={{ textAlign: 'center', color: '#899398', fontSize: 12, marginTop: 30 }}>
          Post-Musical Performer · Diagram Builder · Early prototype
        </footer>
      </div>
    </main>
  );
}

export default App;
