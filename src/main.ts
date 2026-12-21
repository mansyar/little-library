import './lib/zod-config.ts';
import { mount } from 'svelte';
import App from './App.svelte';
import {
  startPwaInstallRuntime,
  startPwaOrientationLock,
  startPwaUpdateRuntime,
} from './lib/pwa/index.ts';
import './styles/tokens.css';
import './styles/fonts.css';
import './styles/global.css';

const target = document.getElementById('app');

startPwaInstallRuntime();
startPwaOrientationLock();

if (import.meta.env.PROD) {
  startPwaUpdateRuntime();
}

if (target) {
  mount(App, { target });
}
