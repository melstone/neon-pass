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

// Default: 80s radio as soon as the browser allows audio.
// Autoplay may be blocked until the first click/tap/key — then it starts once.
void game.unlockAudio();
const armMusicUnlock = () => {
  void game.unlockAudio();
};
window.addEventListener('pointerdown', armMusicUnlock, { once: true, capture: true });
window.addEventListener('keydown', armMusicUnlock, { once: true, capture: true });

// Soft cleanup for HMR
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    garage.dispose();
    hud.dispose();
    game.dispose();
  });
}
