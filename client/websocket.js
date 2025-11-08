// client/websocket.js
// Guard against multiple loads
if (!window.__WS_LOADED__) {
  window.__WS_LOADED__ = true;

  const socket = io();
  window.socket = socket;

  let me = null;

  /** join with username (call after user submits) */
  window.joinWithName = (name) => socket.emit('join', { name });

  /** incoming: initial state */
  socket.on('initialState', ({ ops, me: meInfo, users }) => {
    me = meInfo;
    Canvas.setMyColor(me.color);
    UI.updateUsers(users);
    Canvas.replaceAll(ops);           // full replay
    UI.setConnected(true);
  });

  socket.on('users:update', UI.updateUsers);

  /** live stroke from others */
  socket.on('stroke:begin', ({ from, s }) => Canvas.remoteBegin(from, s));
  socket.on('stroke:point', ({ from, p }) => Canvas.remotePoint(from, p));
  socket.on('op:commit', (op) => Canvas.commit(op)); // stroke or shape
  socket.on('op:remove', ({ id }) => Canvas.removeById(id));
  socket.on('state:replace', (allOps) => Canvas.replaceAll(allOps));

  socket.on('drawing:status', UI.showWhoIsDrawing);

  /** outgoing helpers */
  window.Net = {
    beginStroke: CanvasState => socket.emit('stroke:begin', CanvasState),
    point: (x, y) => socket.emit('stroke:point', { x, y }),
    endStroke: () => socket.emit('stroke:end'),
    addShape: (shapeOp) => socket.emit('shape:add', shapeOp),
    clear: () => socket.emit('canvas:clear'),
    undo: () => socket.emit('ops:undo'),
    redo: () => socket.emit('ops:redo'),
    drawingStatus: (drawing) => socket.emit('drawing:status', { drawing })
  };
}
