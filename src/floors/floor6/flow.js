/* flow.js - the order of the story. Each part ends with next('name'); where you are is saved, and a part you have
   already seen can be skipped. */
import { $, page, S } from './stage.js';
export const PARTS = {};
export const ORDER = ['door', 'book', 'clocks', 'code1', 'stopped', 'drawings', 'code2', 'figure', 'two', 'code3', 'decide', 'swap', 'code4', 'hall', 'booth', 'yard', 'platform', 'code5', 'rescue', 'falseEnd', 'classroom', 'code6', 'backRow', 'midnight', 'ending', 'after'];
const seen = () => page.store.get('seen', []);
export function enter(name) { S.part = name; page.store.set('part', name); $('skip').hidden = name.startsWith('code') || name === 'book' || name === 'after' || !(page.teacher || seen().includes(name)); }
export function next(name) { const s = seen(); if (S.part && !s.includes(S.part)) page.store.set('seen', [...s, S.part]); enter(name); return PARTS[name](); }
export const following = () => ORDER[ORDER.indexOf(S.part) + 1];
export const myName = () => page.store.get('name', '') || '你';
