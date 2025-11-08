// client/canvas.js
// Guard against multiple loads
if (!window.__CANVAS_LOADED__) {
  window.__CANVAS_LOADED__ = true;

const canvas = document.getElementById('drawingCanvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  // scale for crisp lines
  const DPR = window.devicePixelRatio || 1;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.floor(rect.width * DPR);
    canvas.height = Math.floor(rect.height * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.imageSmoothingEnabled = true;
    redrawAll();
  }
  window.addEventListener('resize', resize);

  /** state */
  let myColor = '#000';
  let tool = 'pen';
  let width = 4;

  let ops = [];                              // committed ops (from server)
  const remoteLive = new Map();              // userId -> {points,color,width}
  let isDrawing = false;
  let pendingPoints = [];                    // batched points for local stroke
  let lastSent = 0;

  /** public API for UI */
  window.Canvas = {
    get tool() { return tool; },
    setTool: t => tool = t,
    setWidth: w => width = +w,
    setColor: c => { myColor = c; if (tool === 'pen' || tool === 'pencil' || tool === 'marker' || tool === 'highlighter') ctx.strokeStyle = c; },
    setMyColor: c => { myColor = c; },
    startLocalStroke,          // mousedown
    moveLocalStroke,           // mousemove
    endLocalStroke,            // mouseup
    addShape,                  // commit a shape operation
    commit: (op) => { ops.push(op); drawOp(op); },
    removeById: (id) => { ops = ops.filter(o => o.id !== id); redrawAll(); },
    replaceAll: (all) => { ops = all.slice(); redrawAll(); },
    clearLocal: () => { ops = []; redrawAll(); },
  };

  /** ===== drawing ===== **/
  function drawOp(op) {
    if (op.type === 'stroke') {
      pathStroke(op.points, op.color, op.width, op.tool);
    } else if (op.type === 'shape') {
      drawShape(op);
    }
  }

  function redrawAll() {
    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    ops.forEach(drawOp);
    // also draw remote live strokes for smoothness
    remoteLive.forEach(s => pathStroke(s.points, s.color, s.width, s.tool));
  }

  function pathStroke(points, color, w, t) {
    if (points.length < 2) return;
    ctx.save();
    ctx.globalCompositeOperation = (t === 'eraser') ? 'destination-out' : 'source-over';
    ctx.strokeStyle = color;
    ctx.lineWidth = w;

    // quadratic smoothing
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length - 1; i++) {
      const midX = (points[i].x + points[i + 1].x) / 2;
      const midY = (points[i].y + points[i + 1].y) / 2;
      ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
    }
    const last = points[points.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
    ctx.restore();
  }

  function drawShape(op) {
    const { shape, x, y, w, h, color, width: sw } = op;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = sw;
    ctx.beginPath();

    if (shape === 'rect') {
      ctx.strokeRect(x, y, w, h);
    } else if (shape === 'ellipse') {
      ctx.ellipse(x + w/2, y + h/2, Math.abs(w/2), Math.abs(h/2), 0, 0, Math.PI*2);
      ctx.stroke();
    } else if (shape === 'triangle') {
      ctx.moveTo(x + w/2, y);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x + w, y + h);
      ctx.closePath(); ctx.stroke();
    } else if (shape === 'cube') {
      // simple "3D box" outline
      const d = Math.min(w,h)*0.25;
      ctx.strokeRect(x, y, w, h);
      ctx.strokeRect(x+d, y-d, w, h);
      ctx.moveTo(x, y); ctx.lineTo(x+d, y-d);
      ctx.moveTo(x+w, y); ctx.lineTo(x+w+d, y-d);
      ctx.moveTo(x, y+h); ctx.lineTo(x+d, y+h-d);
      ctx.moveTo(x+w, y+h); ctx.lineTo(x+w+d, y+h-d);
      ctx.stroke();
    } else if (shape === 'star') {
      const cx = x + w/2, cy = y + h/2;
      const R = Math.min(Math.abs(w), Math.abs(h)) / 2;
      const r = R * 0.5; const spikes = 5;
      let rot = Math.PI / 2 * 3; let step = Math.PI / spikes;
      ctx.moveTo(cx, cy - R);
      for (let i=0;i<spikes;i++){
        ctx.lineTo(cx + Math.cos(rot)*R, cy + Math.sin(rot)*R); rot += step;
        ctx.lineTo(cx + Math.cos(rot)*r, cy + Math.sin(rot)*r); rot += step;
      }
      ctx.closePath(); ctx.stroke();
    } else if (shape === 'cloud') {
      // cartoon cloud (four circles)
      const rx = Math.abs(w)/3, ry = Math.abs(h)/3;
      const cx = x + w/2, cy = y + h/2;
      [ [0,0], [-rx,0], [rx,0], [0,-ry], [0,ry] ].forEach(([dx,dy])=>{
        ctx.moveTo(cx+dx+rx, cy+dy);
        ctx.ellipse(cx+dx, cy+dy, rx, ry, 0, 0, Math.PI*2);
      });
      ctx.stroke();
    } else if (shape === 'arrow') {
      // right arrow
      ctx.moveTo(x, y + h/2);
      ctx.lineTo(x + w - Math.min(w,h)*0.25, y + h/2);
      ctx.lineTo(x + w - Math.min(w,h)*0.25, y);
      ctx.lineTo(x + w, y + h/2);
      ctx.lineTo(x + w - Math.min(w,h)*0.25, y + h);
      ctx.lineTo(x + w - Math.min(w,h)*0.25, y + h/2);
      ctx.lineTo(x, y + h/2);
      ctx.stroke();
    } else if (shape === 'speech') {
      const r = Math.min(Math.abs(w), Math.abs(h)) * 0.15;
      const right = x + w, bottom = y + h;
      // rounded rect
      roundRect(ctx, x, y, w, h, r);
      // tail
      ctx.moveTo(x + w*0.25, bottom);
      ctx.lineTo(x + w*0.35, bottom + r);
      ctx.lineTo(x + w*0.45, bottom);
      ctx.stroke();
    }
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, Math.abs(w)/2, Math.abs(h)/2);
    ctx.moveTo(x+rr, y);
    ctx.arcTo(x+w, y, x+w, y+h, rr);
    ctx.arcTo(x+w, y+h, x, y+h, rr);
    ctx.arcTo(x, y+h, x, y, rr);
    ctx.arcTo(x, y, x+w, y, rr);
    ctx.closePath();
  }

  /** live remote stroke handlers */
  window.Canvas.remoteBegin = (from, s) => {
    remoteLive.set(from, { ...s, points: [] });
  };
  window.Canvas.remotePoint = (from, p) => {
    const s = remoteLive.get(from);
    if (!s) return;
    s.points.push(p);
    // draw incrementally (no full replay to avoid "dotted" look)
    pathStroke(s.points.slice(-2), s.color, s.width, s.tool); // last segment
  };

  /** local stroke (with rAF batching + throttled sends) */
  function startLocalStroke(x, y) {
    isDrawing = true;
    pendingPoints = [{ x, y }];
    Net.drawingStatus(true);
    Net.beginStroke({ color: myColor, width, tool });
    animateFlush(); // start rAF loop
  }

  function moveLocalStroke(x, y) {
    if (!isDrawing) return;
    pendingPoints.push({ x, y });
    }
    
  function endLocalStroke() {
    if (!isDrawing) return;
    isDrawing = false;
    flushPoints(true);
    Net.endStroke();
    Net.drawingStatus(false);
  }

  function animateFlush() {
    if (!isDrawing) return;
    flushPoints(false);
    requestAnimationFrame(animateFlush);
  }

  // Send points at most every ~16ms; draw locally immediately
  function flushPoints(force) {
    if (!pendingPoints.length) return;

    // local draw
    const lastTwo = pendingPoints.slice(-2);
    pathStroke(lastTwo, myColor, width, tool);

    const now = performance.now();
    if (force || now - lastSent > 16) {
      const toSend = pendingPoints.splice(0); // all
      for (const p of toSend) Net.point(p.x, p.y);
      lastSent = now;
    }
  }

  /** Shapes **/
  function addShape(shape) {
    // shape = { shape:'rect'|'ellipse'|'triangle'|'cube'|'star'|'cloud'|'arrow'|'speech', x,y,w,h, color, width }
    const op = { ...shape, color: myColor, width };
    Net.addShape(op);
  }

  /** mouse helpers (UI wires these) **/
  function getXY(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left), y: (e.clientY - r.top) };
  }

  // Only handle freehand strokes here - shapes handled in main.js
  canvas.addEventListener('mousedown', (e) => {
    if (!UI.canDraw()) return;
    const shapeTools = ['rect', 'ellipse', 'triangle', 'cube', 'star', 'cloud', 'arrow', 'speech'];
    if (shapeTools.includes(tool)) return; // Let main.js handle shapes
    const { x, y } = getXY(e);
    startLocalStroke(x, y);
  });
  canvas.addEventListener('mousemove', (e) => {
    if (!isDrawing) return;
    const { x, y } = getXY(e);
    moveLocalStroke(x, y);
  });
  window.addEventListener('mouseup', endLocalStroke);

  // Touch support
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (!UI.canDraw() || e.touches.length === 0) return;
    const touch = e.touches[0];
    const { x, y } = getXY({ clientX: touch.clientX, clientY: touch.clientY });
    startLocalStroke(x, y);
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (e.touches.length === 0) return;
    const touch = e.touches[0];
    const { x, y } = getXY({ clientX: touch.clientX, clientY: touch.clientY });
    moveLocalStroke(x, y);
  }, { passive: false });
  window.addEventListener('touchend', (e) => {
    e.preventDefault();
    endLocalStroke();
  }, { passive: false });

  /** init **/
  resize();
}
