import { mount } from 'svelte';
import App from './App.svelte';
import './styles/tokens.css';
import './styles/fonts.css';
import './styles/global.css';

const target = document.getElementById('app');

if (target) {
  mount(App, { target });
}
