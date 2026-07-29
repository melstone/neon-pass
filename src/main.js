import './style.css';
import { RacingGame } from './game/RacingGame.js';
import { GarageMenu } from './ui/GarageMenu.js';
import { RaceHUD } from './ui/RaceHUD.js';

const app = document.getElementById('app');

const canvas = document.createElement('canvas');
canvas.className = 'game-canvas';
app.appendChild(canvas);

const overlay = document.createElement('div');
overlay.className = 'overlay';
app.appendChild(overlay);

const game = new RacingGame(canvas);
const garage = new GarageMenu(overlay, game);
const hud = new RaceHUD(overlay, game);

game.start();

// Soft cleanup for HMR
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    garage.dispose();
    hud.dispose();
    game.dispose();
  });
}
