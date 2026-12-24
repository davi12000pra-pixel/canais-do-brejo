import { Game } from './core/Game.js';
import './style.css';

const appEl = document.getElementById('app');
const game = new Game(appEl);
game.init().catch((err) => {
  console.error('[Canais do Brejo] Erro fatal ao inicializar:', err);
});
