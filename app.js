import { liveSignal, createEffect, bindTextNode, telemetry, setOnlineStatus } from './alegio.js';

// Benchmark Boot Time (Simulating Native Resumability - Zero Hydration CPU Cost)
const bootStartTime = performance.now();

// Initial Default State
const defaultTodos = [
  { id: '1', title: 'Learn Alegio.js Architecture', completed: true },
  { id: '2', title: 'Test LiveSignal with Local-First Persistence', completed: false },
  { id: '3', title: 'Evaluate Zero-Hydration Resumability Engine', completed: false }
];

// Initialize LiveSignal (Bound to LocalStorage + Edge Cloud Sync)
const [todos, setTodos] = liveSignal('todos_state', defaultTodos);
const [currentFilter, setFilter] = liveSignal('filter_state', 'all');

// Resumable App Logic Attachment (Zero Component VDOM Re-render)
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('todo-form');
  const input = document.getElementById('todo-input');
  const listEl = document.getElementById('todo-list');
  const toggleOfflineBtn = document.getElementById('toggle-offline-btn');
  const clearCompletedBtn = document.getElementById('clear-completed-btn');
  const statusBadge = document.getElementById('connection-status');
  const logConsole = document.getElementById('event-logs');
  const clearLogsBtn = document.getElementById('clear-logs');

  // Bind Telemetry Log Console
  telemetry.onLog((entry) => {
    logConsole.textContent += entry + '\n';
    logConsole.scrollTop = logConsole.scrollHeight;
  });

  // Calculate & Display Hydration Boot Time
  const bootEndTime = performance.now();
  const hydrationDuration = (bootEndTime - bootStartTime).toFixed(2);
  document.getElementById('stat-hydration').textContent = `${hydrationDuration} ms`;
  telemetry.log('RESUMABLE_BOOT', `Resumable attach completed in ${hydrationDuration}ms. Skipped VDOM reconciliation.`);

  // Bind Filter Counters to Fine-grained Signals
  createEffect(() => {
    const list = todos();
    document.querySelector('[data-c-text="totalCount"]').textContent = list.length;
    document.querySelector('[data-c-text="activeCount"]').textContent = list.filter(t => !t.completed).length;
    document.querySelector('[data-c-text="completedCount"]').textContent = list.filter(t => t.completed).length;
  });

  // Render Todo Items via Fine-Grained DOM Updates
  createEffect(() => {
    const all = todos();
    const filter = currentFilter();
    const filtered = all.filter(t => {
      if (filter === 'active') return !t.completed;
      if (filter === 'completed') return t.completed;
      return true;
    });

    listEl.innerHTML = '';
    
    if (filtered.length === 0) {
      listEl.innerHTML = `<li class="todo-item" style="justify-content:center; color:var(--text-muted); font-size:0.9rem;">No tasks found in this filter.</li>`;
      return;
    }

    filtered.forEach(todo => {
      const li = document.createElement('li');
      li.className = `todo-item ${todo.completed ? 'completed' : ''}`;
      
      li.innerHTML = `
        <div class="todo-content">
          <div class="custom-checkbox">
            ${todo.completed ? '✓' : ''}
          </div>
          <span class="todo-text">${escapeHtml(todo.title)}</span>
        </div>
        <button class="delete-btn" title="Delete task">&times;</button>
      `;

      // Event Attachment without framework VDOM overhead
      const contentDiv = li.querySelector('.todo-content');
      contentDiv.addEventListener('click', () => toggleTodo(todo.id));

      const deleteBtn = li.querySelector('.delete-btn');
      deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteTodo(todo.id);
      });

      listEl.appendChild(li);
    });
  });

  // Add New Todo Handler
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = input.value.trim();
    if (!title) return;

    const newTodo = {
      id: Date.now().toString(),
      title,
      completed: false
    };

    setTodos(prev => [newTodo, ...prev]);
    input.value = '';
  });

  // Toggle Todo State
  function toggleTodo(id) {
    setTodos(prev => prev.map(t => t.id === id ? { ...t, completed: !t.completed } : t));
  }

  // Delete Todo
  function deleteTodo(id) {
    setTodos(prev => prev.filter(t => t.id !== id));
  }

  // Clear Completed
  clearCompletedBtn.addEventListener('click', () => {
    setTodos(prev => prev.filter(t => !t.completed));
  });

  // Filter Buttons Setup
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      setFilter(btn.dataset.filter);
    });
  });

  // Offline Simulator Toggle
  let isOfflineSimulated = false;
  toggleOfflineBtn.addEventListener('click', () => {
    isOfflineSimulated = !isOfflineSimulated;
    setOnlineStatus(!isOfflineSimulated);

    if (isOfflineSimulated) {
      statusBadge.textContent = 'Offline Mode (Local CRDT Buffer)';
      statusBadge.className = 'badge badge-warning';
      toggleOfflineBtn.textContent = '🌐 Simulate Online Mode';
    } else {
      statusBadge.textContent = 'Online (Local-First Sync Active)';
      statusBadge.className = 'badge badge-success';
      toggleOfflineBtn.textContent = '🌐 Simulate Offline Mode';
    }
  });

  clearLogsBtn.addEventListener('click', () => {
    logConsole.textContent = '';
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
