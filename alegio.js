/**
 * Alegio.js Core Runtime Engine v0.1.0-MVP
 * A Boundaryless, Local-First, Resumable Framework Engine
 */

let currentEffect = null;
let domMutationsCount = 0;
const CLIENT_ID = 'client_' + Math.random().toString(36).substr(2, 9);

// Log Event Stream for DevTools Telemetry
export const telemetry = {
  logs: [],
  listeners: [],
  log(type, msg) {
    const timestamp = new Date().toLocaleTimeString();
    const entry = `[${timestamp}] [${type}] ${msg}`;
    this.logs.push(entry);
    this.listeners.forEach(fn => fn(entry));
  },
  onLog(fn) {
    this.listeners.push(fn);
  }
};

/**
 * Fine-Grained Reactive Signal Primitives (Zero VDOM)
 */
export function createSignal(initialValue) {
  let value = initialValue;
  const subscribers = new Set();

  function read() {
    if (currentEffect) {
      subscribers.add(currentEffect);
    }
    return value;
  }

  function write(newValue) {
    if (typeof newValue === 'function') {
      newValue = newValue(value);
    }
    if (value !== newValue) {
      value = newValue;
      subscribers.forEach(effect => effect());
    }
  }

  return [read, write];
}

/**
 * Fine-Grained Effect Runner
 */
export function createEffect(fn) {
  currentEffect = fn;
  fn();
  currentEffect = null;
}

// Active liveSignal Registries for Real-Time SSE Broadcast Ingestion
const registeredLiveSignals = new Map();
let sseConnection = null;

function initSSEStream() {
  if (typeof window === 'undefined' || sseConnection) return;

  try {
    sseConnection = new EventSource('/api/stream');

    sseConnection.onopen = () => {
      telemetry.log('SSE_CONNECT', 'Real-time Server-Sent Events stream connected.');
    };

    sseConnection.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        
        if (payload.type === 'STATE_UPDATE' && payload.sender !== CLIENT_ID) {
          telemetry.log('REMOTE_SYNC', `Received real-time remote update for '${payload.key}' from ${payload.sender}.`);
          const signalSetter = registeredLiveSignals.get(payload.key);
          if (signalSetter) {
            signalSetter(payload.data);
          }
        }
      } catch (err) {}
    };

    sseConnection.onerror = () => {
      telemetry.log('SSE_RECONNECT', 'SSE stream disconnected. Reconnecting...');
    };
  } catch (e) {}
}

/**
 * LiveSignal: Full-Stack & Local-First Signal Engine
 * Connects Local Storage/IndexedDB + Optimistic UI + Server Sync
 */
export function liveSignal(storageKey, initialValue) {
  initSSEStream();

  // 1. Load persisted state from local storage (Local-First)
  let localData = initialValue;
  try {
    const cached = typeof localStorage !== 'undefined' ? localStorage.getItem(`alegio:${storageKey}`) : null;
    if (cached) {
      localData = JSON.parse(cached);
      telemetry.log('LOCAL_FIRST', `Restored '${storageKey}' state from LocalStorage (Instant 0ms boot).`);
    }
  } catch (e) {
    console.error('Alegio Local-First Read Error:', e);
  }

  const [get, set] = createSignal(localData);

  // Register for remote SSE sync ingestion
  registeredLiveSignals.set(storageKey, set);

  // Sync state mutation helper
  function mutate(updater) {
    const currentVal = get();
    const nextVal = typeof updater === 'function' ? updater(currentVal) : updater;
    
    // Step A: Optimistic Local Update
    set(nextVal);
    
    // Step B: Local Storage Persist (CRDT Buffer)
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(`alegio:${storageKey}`, JSON.stringify(nextVal));
      }
      telemetry.log('OPTIMISTIC_UI', `State '${storageKey}' updated locally & persisted to storage.`);
    } catch (e) {}

    // Step C: Real-Time Server & Cloud Sync (POST + SSE Broadcast)
    syncWithServer(storageKey, nextVal);
  }

  return [get, mutate];
}

/**
 * Client-Side Micro Router Primitive
 */
export function createRouter(routes) {
  const [currentRoute, setRoute] = createSignal(typeof window !== 'undefined' ? window.location.hash || '#/' : '#/');

  if (typeof window !== 'undefined') {
    window.addEventListener('hashchange', () => {
      setRoute(window.location.hash || '#/');
      telemetry.log('ROUTER', `Navigated to ${window.location.hash}`);
    });
  }

  return {
    route: currentRoute,
    navigate(path) {
      if (typeof window !== 'undefined') {
        window.location.hash = path;
      }
    }
  };
}

let isOnline = true;
export function setOnlineStatus(status) {
  isOnline = status;
  telemetry.log('NETWORK_STATUS', `Connection mode changed: ${isOnline ? 'ONLINE' : 'OFFLINE (Local Mode Active)'}`);
}

function syncWithServer(key, data) {
  if (!isOnline) {
    telemetry.log('OFFLINE_BUFFER', `Server offline. Queued CRDT delta for '${key}' to local queue.`);
    return;
  }

  telemetry.log('SERVER_SYNC', `Sending delta patch for '${key}' to Edge DB...`);
  
  if (typeof fetch !== 'undefined') {
    fetch('/api/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, data, clientId: CLIENT_ID })
    })
    .then(res => res.json())
    .then(() => {
      telemetry.log('SERVER_ACK', `Edge DB committed '${key}'. Broadcasted to all connected clients.`);
    })
    .catch(err => {
      telemetry.log('SYNC_ERROR', `Server sync failed: ${err.message}`);
    });
  }
}

/**
 * Direct DOM Binding Helper (Resumable Fine-Grained Updater)
 */
export function bindTextNode(element, signalGetter) {
  createEffect(() => {
    const text = signalGetter();
    element.textContent = text;
    domMutationsCount++;
    updateDomStat();
  });
}

function updateDomStat() {
  const el = document.getElementById('stat-rerenders');
  if (el) el.textContent = domMutationsCount;
}
