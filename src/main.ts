import Phaser from 'phaser';
import { H, RES, W } from './config';
import { BootScene } from './scenes/Boot';
import { MenuScene } from './scenes/Menu';
import { RunScene } from './scenes/Run';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W * RES,
  height: H * RES,
  backgroundColor: '#ffffff',
  antialias: true,
  roundPixels: false,
  input: { activePointers: 3 },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [BootScene, MenuScene, RunScene],
});
