// client/main.js - Tool button wiring and color/width handlers
(() => {
  // Wire up tool buttons
  document.querySelectorAll('[data-tool]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-tool]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      if (window.Canvas) {
        Canvas.setTool(btn.dataset.tool);
      }
    });
  });

  // Legacy tool button IDs (map to data-tool)
  const toolMap = {
    'tool-pen': 'pen',
    'tool-pencil': 'pencil',
    'tool-marker': 'marker',
    'tool-highlighter': 'highlighter',
    'tool-eraser': 'eraser',
    'tool-rect': 'rect',
    'tool-ellipse': 'ellipse',
    'tool-triangle': 'triangle',
    'tool-cube': 'cube',
    'tool-star': 'star',
    'tool-cloud': 'cloud',
    'tool-arrow': 'arrow',
    'tool-speech': 'speech'
  };

  Object.entries(toolMap).forEach(([id, tool]) => {
    const btn = document.getElementById(id);
    if (btn) {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tool-button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (window.Canvas) {
          Canvas.setTool(tool);
        }
      });
    }
  });

  // Color picker
  const colorPicker = document.getElementById('colorPicker');
  if (colorPicker && window.Canvas) {
    colorPicker.addEventListener('input', (e) => {
      Canvas.setColor(e.target.value);
    });
  }

  // Width slider
  const widthRange = document.getElementById('widthRange');
  const widthValue = document.getElementById('strokeWidthValue');
  if (widthRange && window.Canvas) {
    widthRange.addEventListener('input', (e) => {
      const val = e.target.value;
      if (widthValue) widthValue.textContent = val;
      Canvas.setWidth(val);
    });
  }

  // Shape drawing handlers (for shape tools)
  let shapeStart = null;
  let shapePreview = null;
  const canvas = document.getElementById('drawingCanvas');
  
  if (canvas) {
    const shapeTools = ['rect', 'ellipse', 'triangle', 'cube', 'star', 'cloud', 'arrow', 'speech'];
    
    canvas.addEventListener('mousedown', (e) => {
      if (!window.UI || !UI.canDraw()) return;
      const tool = window.Canvas ? (window.Canvas.tool || 'pen') : 'pen';
      if (shapeTools.includes(tool)) {
        const rect = canvas.getBoundingClientRect();
        shapeStart = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        shapePreview = shapeStart;
        e.preventDefault();
      }
    });

    canvas.addEventListener('mousemove', (e) => {
      if (!shapeStart) return;
      const rect = canvas.getBoundingClientRect();
      shapePreview = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      // Could add preview rendering here
    });

    window.addEventListener('mouseup', (e) => {
      if (!shapeStart || !shapePreview) return;
      const tool = window.Canvas ? (window.Canvas.tool || 'pen') : 'pen';
      if (shapeTools.includes(tool) && window.Canvas && window.Canvas.addShape) {
        const x = Math.min(shapeStart.x, shapePreview.x);
        const y = Math.min(shapeStart.y, shapePreview.y);
        const w = Math.abs(shapePreview.x - shapeStart.x);
        const h = Math.abs(shapePreview.y - shapeStart.y);
        if (w > 5 && h > 5) { // minimum size
          Canvas.addShape({ shape: tool, x, y, w, h });
        }
      }
      shapeStart = null;
      shapePreview = null;
    });
  }
})();
