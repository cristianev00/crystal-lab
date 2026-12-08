/* page.ts  -  the page shell of index.html: element lookup, the floor's name, the header switches.
   (The fonts and src/style.css are imported by engine/game.ts, so this module also loads in Node tests.) */
import type { Bilingual } from '../engine/contract.ts';

export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

export function setBrand(title: Bilingual): void {
    document.title = title.zh;
    (document.querySelector('.brand .zh') as HTMLElement).textContent = title.zh;
    (document.querySelector('.brand .en') as HTMLElement).textContent = title.en;
}

/* the header switches: '声音 开/关' and Floor 3's '惊吓 开/关' */
export function showSound(on: boolean): void {
    $('sound').textContent = on ? '声音 开' : '声音 关';
}

export function showScares(on: boolean): void {
    $('scares').textContent = on ? '惊吓 开' : '惊吓 关';
    $('scares').title = on ? 'Scares on' : 'Scares off';
}

/* the room-change wipe over the 3D window */
export const WIPE = '#wipe';
