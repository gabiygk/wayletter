import type { Scene } from '../shared/catalog';
import canal from './scenes/canal.svg?raw';
import castle from './scenes/castle.svg?raw';
import city from './scenes/city.svg?raw';
import coast from './scenes/coast.svg?raw';
import deer from './scenes/deer.svg?raw';
import festival from './scenes/festival.svg?raw';
import gate from './scenes/gate.svg?raw';
import harbor from './scenes/harbor.svg?raw';
import island from './scenes/island.svg?raw';
import lake from './scenes/lake.svg?raw';
import mountain from './scenes/mountain.svg?raw';
import onsen from './scenes/onsen.svg?raw';
import park from './scenes/park.svg?raw';
import pine from './scenes/pine.svg?raw';
import snow from './scenes/snow.svg?raw';
import temple from './scenes/temple.svg?raw';
import village from './scenes/village.svg?raw';
import volcano from './scenes/volcano.svg?raw';

export const SCENES: Record<Scene, string> = { canal, castle, city, coast, deer, festival, gate, harbor, island, lake, mountain, onsen, park, pine, snow, temple, village, volcano };
/** The color each picture was drawn on. The same ones are in style.css, under "The city cards". */
export const BACK: Record<Scene, string> = {
  city: '#d42d14', mountain: '#fffaf2', temple: '#ffb3c6', snow: '#1d5b3f', coast: '#f5993d', lake: '#ffd9a0', harbor: '#ff8fab', festival: '#ffb3c6',
  canal: '#a31c2c', deer: '#b9d39a', gate: '#bfe6e0', castle: '#bfe3ec', village: '#d8c4e6', onsen: '#1f3f5c', island: '#ffe08a', volcano: '#ffb08a', park: '#2b2150', pine: '#efe6c4',
};
