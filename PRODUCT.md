# PRODUCT.md

register: product

## Product purpose
A classroom escape-room game for the last two weeks of an introductory C course. The teacher built everything visual; students only complete short C functions in a built-in editor. Each correct function unlocks the next room. The page runs C with its own interpreter and explains mistakes for beginners.

## Users
- **Students (primary):** first-year students in China, reading Chinese first. Many are timid, some missed sessions, some lose focus easily. They work alone on lab PCs (often 1366×768 or 1920×1080, Windows, Chrome or Edge, sometimes offline).
- **Teacher (secondary):** explains one room live on a projector (often 1280×720), then students solve the next room. Reads the English lines as a guide. Uses `#teacher` mode to show answers.

## Constraints
- Must open by double-click from a USB stick: one offline HTML file, no install, no network.
- Text is Chinese first (students), English second and quieter (teacher's guide).
- One concept per room: return, if and ||, loops, char, arrays, struct.
- 45-minute periods: one room explained, one room solved.

## Tone
Calm, focused and a little playful. Mistakes are safe: the room reacts and explains, nobody is judged. No countdown pressure.

## Visual direction (from the teacher)
- The interface around the game is retro and monochrome.
- The only colour, and the only realistic or 3D image, is the room scene and its animations.
- Minimalist and elegant: remove anything that does not help the student solve the room.

## Anti-references
- Generic dark "hacker terminal" with neon green.
- SaaS dashboards: cards everywhere, gradients, emoji buttons.
- Childish cartoon UI with loud colours on every element.

## Strategic principles
1. The room shows the result; the text only explains it.
2. Everything needed to solve a room fits on one screen without scrolling.
3. A wrong answer is information, never a punishment.
