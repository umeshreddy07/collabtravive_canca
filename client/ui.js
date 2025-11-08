// client/ui.js
if (!window.__UI_LOADED__) {
  window.__UI_LOADED__ = true;

  const nameInput = document.getElementById('username');
  const startBtn = document.getElementById('startBtn');
  const whoDraws = document.getElementById('drawingIndicator');
  const usersList = document.getElementById('usersOnline');
  const undoBtn = document.getElementById('undoBtn');
  const redoBtn = document.getElementById('redoBtn');
  const clearBtn = document.getElementById('clearBtn');
  const saveBtn = document.getElementById('saveBtn');

  let connected = false;

  if (startBtn && nameInput) {
    startBtn.addEventListener('click', () => {
      if (connected) return;
      if (window.joinWithName) {
        window.joinWithName(nameInput.value || 'Guest');
      }
    });

    nameInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        startBtn.click();
      }
    });
  }

  if (undoBtn) undoBtn.addEventListener('click', () => Net && Net.undo());
  if (redoBtn) redoBtn.addEventListener('click', () => Net && Net.redo());
  if (clearBtn) clearBtn.addEventListener('click', () => Net && Net.clear());
  if (saveBtn) saveBtn.addEventListener('click', () => {
    const c = document.getElementById('drawingCanvas');
    const link = document.createElement('a');
    link.download = `canvas-${Date.now()}.png`;
    link.href = c.toDataURL('image/png');
    link.click();
  });

  window.UI = {
    setConnected: (ok) => { 
      connected = ok; 
      document.body.classList.toggle('connected', ok);
      if (startBtn) startBtn.disabled = ok;
      if (nameInput) nameInput.disabled = ok;
    },
    canDraw: () => connected,
    updateUsers: (users) => {
      if (!usersList) return;
      usersList.innerHTML = '';
      users.forEach(u => {
        const li = document.createElement('li');
        li.innerHTML = `<span class="dot" style="background:${u.color}"></span>${u.name}`;
        usersList.appendChild(li);
      });
    },
    showWhoIsDrawing: ({ name, drawing }) => {
      if (!whoDraws) return;
      if (drawing) {
        whoDraws.style.display = 'block';
        whoDraws.textContent = `${name} is drawing…`;
      } else {
        whoDraws.style.display = 'none';
      }
    }
  };
}

