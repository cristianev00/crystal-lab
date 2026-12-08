/* taskFit.ts  -  Floor 4's own fit of the TASK box on the projector (1280x720 and other short screens), without
   touching the shared page style (src/style.css, which Floors 1–3 use): once a hint is open, the story line under the
   hints steps aside, so the task, the note, the calls and both hints fit without a scroll. The story is still there
   when no hint is open, and on taller screens (1366x768 and up) it stays. Added once, by the floor's prepare step. */
const CSS = `
@media (max-height: 740px) {
  #task .hints:not(:empty) ~ .story { display: none; }
}
`;

export async function fitTask(): Promise<void> {
    if (typeof document === 'undefined' || document.getElementById('f4-task-fit')) return;
    const style = document.createElement('style');
    style.id = 'f4-task-fit';
    style.textContent = CSS;
    document.head.appendChild(style);
}
