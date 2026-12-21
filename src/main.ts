import { invoke } from '@tauri-apps/api/core';

async function main() {
  const app = document.getElementById('app');
  if (!app) return;

  // Ping the backend to confirm the Tauri bridge is working
  let message = 'Tauri bridge not ready';
  try {
    message = await invoke<string>('ping');
  } catch {
    // ping command not registered yet — that's OK for M0
  }

  app.innerHTML = `
    <h1>Pomodoro Desktop</h1>
    <p>Backend says: ${message}</p>
  `;
}

main();