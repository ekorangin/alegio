import { liveSignal, createEffect, telemetry, setOnlineStatus } from './alegio.js';

const bootStartTime = performance.now();

// Initial Default Projects/Tasks Data
const defaultTasks = [
  { id: '1', title: 'Design Alegio.js Engine Architecture', priority: 'High', status: 'done' },
  { id: '2', title: 'Implement LiveSignal & Local-First Sync', priority: 'Medium', status: 'done' },
  { id: '3', title: 'Test Real-Time SSE Multi-Client Broadcast', priority: 'High', status: 'progress' },
  { id: '4', title: 'Optimize Resumability Compiler & npm Package', priority: 'Low', status: 'todo' }
];

// Initialize LiveSignal (Bound to Storage + Edge Server DB)
const [tasks, setTasks] = liveSignal('nexus_tasks_state', defaultTasks);

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('nexus-form');
  const titleInput = document.getElementById('task-title');
  const priorityInput = document.getElementById('task-priority');

  const listTodo = document.getElementById('list-todo');
  const listProgress = document.getElementById('list-progress');
  const listDone = document.getElementById('list-done');

  const countTodo = document.getElementById('count-todo');
  const countProgress = document.getElementById('count-progress');
  const countDone = document.getElementById('count-done');

  const toggleNetBtn = document.getElementById('toggle-network-btn');
  const syncBadge = document.getElementById('sync-status');
  const logStream = document.getElementById('nexus-logs');

  // Bind Telemetry Logging
  telemetry.onLog((entry) => {
    if (logStream) {
      logStream.textContent += entry + '\n';
      logStream.scrollTop = logStream.scrollHeight;
    }
  });

  // Calculate & Display Boot Duration (Native Resumability)
  const bootEndTime = performance.now();
  const duration = (bootEndTime - bootStartTime).toFixed(2);
  const bootMetric = document.getElementById('metric-boot');
  if (bootMetric) bootMetric.textContent = `${duration} ms`;

  telemetry.log('NEXUS_BOOT', `Alegio Nexus app initialized in ${duration}ms (Skipped VDOM).`);

  // Sidebar Tab Switching Logic
  document.querySelectorAll('.menu-item').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.menu-item').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.view-panel').forEach(v => v.classList.remove('active'));

      btn.classList.add('active');
      const targetPanel = document.getElementById(`view-${btn.dataset.tab}`);
      if (targetPanel) targetPanel.classList.add('active');
      
      const pageTitle = document.getElementById('page-title');
      if (pageTitle) {
        pageTitle.textContent = btn.dataset.tab === 'kanban' ? 'Task Workspace' : 'Live Metrics & DevTools';
      }
    });
  });

  // Add Task Handler
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = titleInput.value.trim();
    if (!title) return;

    const newTask = {
      id: Date.now().toString(),
      title,
      priority: priorityInput.value,
      status: 'todo'
    };

    setTasks(prev => [newTask, ...prev]);
    titleInput.value = '';
  });

  // Reactive DOM Rendering Engine via fine-grained signals
  createEffect(() => {
    const list = tasks();

    // Update Metric counters
    const todoItems = list.filter(t => t.status === 'todo');
    const progressItems = list.filter(t => t.status === 'progress');
    const doneItems = list.filter(t => t.status === 'done');

    countTodo.textContent = todoItems.length;
    countProgress.textContent = progressItems.length;
    countDone.textContent = doneItems.length;

    const signalMetric = document.getElementById('metric-signals');
    if (signalMetric) signalMetric.textContent = list.length;

    // Render Columns
    renderColumn(listTodo, todoItems);
    renderColumn(listProgress, progressItems);
    renderColumn(listDone, doneItems);
  });

  function renderColumn(container, items) {
    container.innerHTML = '';
    if (items.length === 0) {
      container.innerHTML = `<div style="text-align:center; padding:2rem; color:var(--text-muted); font-size:0.8rem;">Empty</div>`;
      return;
    }

    items.forEach(task => {
      const card = document.createElement('div');
      card.className = 'task-item';
      
      const tagClass = task.priority === 'High' ? 'tag-high' : (task.priority === 'Medium' ? 'tag-medium' : 'tag-low');

      card.innerHTML = `
        <div class="task-title">${escapeHtml(task.title)}</div>
        <div class="task-meta">
          <span class="task-tag ${tagClass}">${task.priority}</span>
          <div class="task-actions">
            ${task.status !== 'todo' ? `<button class="task-btn move-left" title="Move Left">◀</button>` : ''}
            ${task.status !== 'done' ? `<button class="task-btn move-right" title="Move Right">▶</button>` : ''}
            <button class="task-btn delete-task" title="Delete">✕</button>
          </div>
        </div>
      `;

      // Event Attachment
      const moveLeft = card.querySelector('.move-left');
      const moveRight = card.querySelector('.move-right');
      const deleteBtn = card.querySelector('.delete-task');

      if (moveLeft) moveLeft.addEventListener('click', () => moveTask(task.id, -1));
      if (moveRight) moveRight.addEventListener('click', () => moveTask(task.id, 1));
      deleteBtn.addEventListener('click', () => deleteTask(task.id));

      container.appendChild(card);
    });
  }

  function moveTask(id, direction) {
    const statuses = ['todo', 'progress', 'done'];
    setTasks(prev => prev.map(t => {
      if (t.id === id) {
        const currentIndex = statuses.indexOf(t.status);
        const nextIndex = Math.min(Math.max(currentIndex + direction, 0), 2);
        return { ...t, status: statuses[nextIndex] };
      }
      return t;
    }));
  }

  function deleteTask(id) {
    setTasks(prev => prev.filter(t => t.id !== id));
  }

  // Network Offline Switcher
  let isOffline = false;
  toggleNetBtn.addEventListener('click', () => {
    isOffline = !isOffline;
    setOnlineStatus(!isOffline);

    if (isOffline) {
      syncBadge.textContent = 'Offline Mode (Local Buffer Active)';
      syncBadge.className = 'badge badge-offline';
      toggleNetBtn.textContent = '🌐 Simulate Online Mode';
    } else {
      syncBadge.textContent = 'Online (SSE Synced)';
      syncBadge.className = 'badge badge-online';
      toggleNetBtn.textContent = '🌐 Simulate Offline Mode';
    }
  });
});

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (m) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[m]);
}
