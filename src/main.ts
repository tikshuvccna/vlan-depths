import Phaser from 'phaser';
import './style.css';
import './learn/learn.css';
import { FLOORS } from './data/floors';
import { PlayScene } from './game/PlayScene';
import { initInput } from './game/input';
import { openTitle } from './game/menus';
import { unlockAudio, setMood } from './sfx';
import { save, store } from './game/save';
import { addMagnet, resetSession } from './game/PlayScene';

const params = new URLSearchParams(location.search);
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 960,
  height: 540,
  backgroundColor: '#0b1020',
  pixelArt: false,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [],
  input: { keyboard: { capture: [] } },
  fps: { target: 60 },
});
initInput();
game.scene.add('play', PlayScene, false);
const begin = (fresh: boolean) => {
  unlockAudio();
  resetSession();
  if (fresh) {
    save.checkpoint = { floor: 'lobby', x: 5, y: 16 };
    save.vlan = 1;
    addMagnet(60);
    store();
  }
  game.scene.start('play', { floor: save.checkpoint.floor, spawn: 'checkpoint' });
};
// test and sharing hooks: ?floor=f2&cheat
if (params.has('floor')) {
  if (params.has('cheat')) {
    save.lessons.l30 = { quiz: true, medal: 1 };
    save.abilities.paint = true;
    store();
  }
  const f = FLOORS[params.get('floor')!] ?? FLOORS.lobby;
  const entry = f.rows.findIndex((row) => row.includes('U'));
  save.checkpoint = {
    floor: f.id,
    x: Number(params.get('x') ?? 3),
    y: Number(params.get('y') ?? (entry >= 0 ? entry : 16)),
  };
  store();
  begin(false);
} else {
  setMood('');
  openTitle(begin);
}
const rot = document.getElementById('rotate')!;
const chk = () => rot.classList.toggle('hide', !(matchMedia('(pointer: coarse)').matches && innerHeight > innerWidth));
addEventListener('resize', chk);
chk();
