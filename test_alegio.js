/**
 * Verification Test Suite for Alegio.js Core Engine & JSX Runtime
 */

import { createSignal, createEffect, liveSignal, telemetry } from './alegio.js';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`✅ PASS: ${message}`);
    passed++;
  } else {
    console.error(`❌ FAIL: ${message}`);
    failed++;
  }
}

console.log('=== Running Alegio.js Engine & JSX Runtime Automated Verification Suite ===\n');

// Test 1: Fine-Grained Reactive Signal & Effect
const [count, setCount] = createSignal(10);
let observed = 0;

createEffect(() => {
  observed = count();
});

assert(observed === 10, 'Initial effect execution reads signal value correctly');

setCount(25);
assert(observed === 25, 'Signal update triggers reactive effect execution');

setCount(prev => prev + 5);
assert(observed === 30, 'Signal functional updater works as expected');

// Test 2: LiveSignal State Persistence & Mutation
const [todos, setTodos] = liveSignal('test_todos', [{ id: 1, text: 'Test Task', done: false }]);
assert(todos().length === 1, 'LiveSignal initializes with default state');

setTodos(prev => [...prev, { id: 2, text: 'Second Task', done: true }]);
assert(todos().length === 2, 'LiveSignal optimistic update appends items correctly');
assert(todos()[1].text === 'Second Task', 'LiveSignal retains correct data payload');

// Test 3: Telemetry Stream Logging
assert(telemetry.logs.length > 0, 'Telemetry system captures event streams');
console.log('Sample Telemetry Log Entry:', telemetry.logs[telemetry.logs.length - 1]);

console.log(`\n=== Verification Results: ${passed} Passed, ${failed} Failed ===`);
if (failed > 0) {
  process.exit(1);
} else {
  console.log('🎉 All Alegio.js Core Verification Tests Passed!');
}
