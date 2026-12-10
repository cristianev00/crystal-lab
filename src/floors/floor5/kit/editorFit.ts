/* editorFit.ts  -  every Floor 5 starter (at most 20 lines, the longest about 76 characters) shows whole in the editor
   on the projector (1280x720) and the lab screens (1366x768), with no scrolling: the student sees all of the program
   at once. The shared page style (src/style.css, short screens) sets the code at 13.5 px on 1.45 lines with 6 px
   above and below: 20 lines are then 2 px taller than the editor at 1280x720 (the last line half cut, a scroll bar),
   and a 76-character line wraps onto a second line there. Floor 5's own style, added once by the floor's prepare
   step (Floors 1-4 never load it), sets the lines a little closer and the gutter a little narrower on the same short
   screens: 20 lines need 381 px of the 401 the editor has at 1280x720, and the widest line fits. */
const CSS = `
@media (max-height: 800px) and (min-height: 641px) and (min-width: 1101px) {
  #code .cm-scroller { line-height: 1.38; }
  #code .cm-content { padding: 4px 0; }
  #code .cm-lineNumbers .cm-gutterElement { padding: 0 6px 0 6px; }
}
`;

export async function fitEditor(): Promise<void> {
    if (typeof document === 'undefined' || document.getElementById('f5-editor-fit')) return;
    const style = document.createElement('style');
    style.id = 'f5-editor-fit';
    style.textContent = CSS;
    document.head.appendChild(style);
}
