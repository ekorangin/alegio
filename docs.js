import { createSignal, createEffect } from './alegio.js';

// Global window exposure for live playground execution
window.Alegio = { createSignal, createEffect };

document.addEventListener('DOMContentLoaded', () => {
  // 1. Copy CLI Command Button
  const copyBtn = document.querySelector('.copy-btn');
  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      navigator.clipboard.writeText('npx create-alegio-app my-app');
      copyBtn.textContent = '✅';
      setTimeout(() => { copyBtn.textContent = '📋'; }, 2000);
    });
  }

  // 2. Interactive Documentation Tabs
  const tabs = document.querySelectorAll('.doc-tab');
  const panels = document.querySelectorAll('.doc-panel');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      panels.forEach(p => p.classList.remove('active'));

      tab.classList.add('active');
      const targetPanel = document.getElementById(`panel-${tab.dataset.tab}`);
      if (targetPanel) {
        targetPanel.classList.add('active');
      }
    });
  });

  // 3. Live Code Playground Evaluator
  const runBtn = document.getElementById('run-playground');
  const codeInput = document.getElementById('code-input');

  function runPlaygroundCode() {
    try {
      const code = codeInput.textContent;
      // Execute playground code safely
      const evalFn = new Function(code);
      evalFn();
    } catch (err) {
      console.error('Playground Execution Error:', err);
      const output = document.getElementById('playground-output');
      if (output) {
        output.innerHTML = `<span style="color:#f43f5e; font-family:monospace; font-size:0.8rem;">Error: ${err.message}</span>`;
      }
    }
  }

  if (runBtn) {
    runBtn.addEventListener('click', runPlaygroundCode);
  }

  // Initial Run on Load
  runPlaygroundCode();
});
