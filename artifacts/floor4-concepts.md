# Floor 4 · strings: themes and rooms (for the user to pick and approve)

Class 3 of five review classes. One simple strings idea per room. Nothing is built until you pick a theme.

**Where the story is:** Floor 3 ended with Clara's light opening the roof door. Behind it a narrow stair goes up into
the attic, under the roof. Whatever is up there is the theme.

## Themes, round 2 (round 1 set aside on 2026-12-08: too old-fashioned for 19-year-olds)

What the research says that age group in China likes (sources at the end): horror and mystery escape rooms (they go
to scream and let off stress); Chinese myth with real visual craft (Black Myth: Wukong, Ne Zha 2); stylish retro-neon
city looks (Zenless Zone Zero: VHS, vinyl, neon); Hong Kong nostalgia rooms (neon streets, gangster films, Cantopop);
MOBAs and arcade/esports culture.

The story stays: the clockmaker and his sister Clara. Clara's light opened the roof door. Each theme is what lies
behind it.

(The neon street was dropped on 2026-12-08: neon looks "AI style". No neon in any theme below.)

### A · 末班车 The last train (an empty station at midnight)
- **Story:** behind the roof door there's no roof, only a stair down into a train station that shouldn't be there. It's
  the clockmaker's station: every train in it left at midnight, the moment his clocks stopped. Clara's nephew was meant
  to come home on the last train. The departure board has his name on it, half spelled.
- **Strings metaphor:** a split-flap departure board. Each flap is one character, the flaps clack round to spell a
  station name, and the blank flap after it is the stop. A ticket prints its destination letter by letter.
- **Picture:** a real 1990s station hall: white and green tiles, flickering fluorescent tubes, a mechanical split-flap
  board, wooden benches, a ticket window with a brass grille, a station clock stopped at 00:00, a lost-property shelf.
  Realistic, a little dirty, cold light. No neon.
- **Eerie:** liminal-space mood. The board clacks to a new name when you look away; an announcement plays for a train
  that never comes; the last carriage waits at the platform with one light on.
- **Taps:** "liminal space" and anomaly-spotting corridor games, a horror genre young players love; the empty-
  station mood. Spotting what changed in the room is exactly how our hidden clues work.

### B · 游戏厅 The haunted arcade (1990s game hall)
- **Story:** in the attic is the clockmaker's last invention: a whole game hall of cabinets he built, still switched on.
  The player is pulled into it. Each room is one machine; finish its game and the next lights up.
- **Strings metaphor:** high-score names are three letters and the end; a game's message line ("GAME OVER",
  "INSERT COIN") is a row of chars the machine prints one by one until it reaches the stop.
- **Picture:** a real Chinese 游戏厅 from the 90s, not a glowing one: worn carpet, cigarette burns on the panels,
  wood-grain cabinets with scratched joysticks, a counter selling tokens (游戏币) in a glass jar, a soda fridge, plain
  ceiling tubes. Pixel art only on the CRT screens. No neon.
- **Eerie:** a cabinet plays by itself, "PLAYER 2 JOINED"; the high-score table holds names of people who never left.
- **Taps:** game culture (MOBA and esports players), 90s game-hall nostalgia, retro pixel style.

### C · 天宫 The sky palace (Chinese myth)
- **Story:** above the roof, Clara's light becomes a stair of clouds up to a celestial palace where time is kept. The
  clockmaker learned his craft from its water clocks. The palace's talismans have been broken.
- **Strings metaphor:** a talisman (符) is a row of symbols closed by a red seal; break the order or lose the seal and the
  spell fails.
- **Picture:** red pillars and gold roofs on clouds, bronze water clocks, hanging talisman strips that glow, a guardian
  statue that turns its head.
- **Eerie:** the guardian statues move when you look away; a talisman burns itself; voices chant in the clouds.
- **Taps:** guochao and myth (Black Myth: Wukong, Ne Zha 2).
- **Problem:** C strings in this course are ASCII letters, so the talismans would carry English letters or pinyin,
  which feels off in a Chinese mythic palace. I'd only pick this one if that doesn't bother you.

**My pick: A, then B.** A's split-flap board is the clearest picture of a string (one flap per character, then a
blank), it's real and grounded rather than stylised, and it gives the strongest eerie mood. B is the strongest pull
for gamers.

Sources: [YPulse, Gen Z favourite games 2026](https://www.ypulse.com/article/2026/05/07/gen-zs-top-10-favorite-video-and-mobile-games-in-2026/) ·
[Sekkei, top games in China 2026](https://sekkeidigitalgroup.com/top-10-most-played-online-games-in-china/) ·
[Statista, university students' mobile genres](https://www.statista.com/statistics/1464122/china-number-of-monthly-active-mobile-game-app-users-among-university-students-by-genre) ·
[SCMP, Hong Kong-themed escape rooms](https://www.scmp.com/news/people-culture/trending-china/article/3230766/china-gamers-gripped-hong-kong-themed-escape-rooms-which-recreate-iconic-city-scenes-gangster-film) ·
[iChongqing, why young people pay for escape rooms (2026)](https://www.ichongqing.info/2026/05/29/decoding-youth-economy%E4%B8%A8paying-for-escape-rooms-what-are-young-people-seeking-behind-the-secret-doors/) ·
[People's Daily, youth emotional consumption](http://en.people.cn/n3/2025/1202/c90000-20397346.html) ·
[People's Daily, Chinese animation among young audiences](https://en.people.cn/n3/2025/0317/c90000-20290187.html) ·
[Heritage (MDPI) 2026, Black Myth: Wukong and youth cultural pride](https://www.mdpi.com/2571-9408/9/5/181) ·
[PCGamesN, Zenless Zone Zero review](https://www.pcgamesn.com/zenless-zone-zero/review)

## The rooms (theme-neutral; the props change with the theme)

Same shape as Floor 3: five rooms, each one idea in order, then a bonus. Per-PC letters and numbers from the seed; a
clue hidden in rooms 2–5 (it glows if nobody finds it); one two-part task (room 4); a meta-puzzle in the bonus; the
second hint costs a star. Only `char s[]`, `'\0'`, loops and `if`. No `strlen`, no `<string.h>`.

| # | Idea | What the student does | Starter bug | Clue (per PC) | ★ |
|---|---|---|---|---|---|
| 1 | A string ends in `'\0'` | `end_tape(s, n)` puts the stop after the last letter | writes `s[n] = '0'` (the digit zero), not `'\0'`: fix 1 thing | none (room 1) | ★ |
| 2 | Walk to the `'\0'` (length) | `fee(s)` counts letters until `'\0'` and returns letters × PRICE | loop stops at `' '` instead of `'\0'`, and no price: fix 2 things | the price per letter, on a rate card (3–6) | ★★ |
| 3 | Count one character | `count_code(s)` counts how many times the code letter appears | write the `if` | which letter, e.g. `'E'`, in the operator's notebook | ★★ |
| 4 | Change characters | `repair(s)` turns every `'#'` (a smudge) into the right letter **and** returns how many it changed | write the `if` and the count: two parts | the right letter, under the desk lamp | ★★★ |
| 5 | Copy a string | `copy_from(dst, src)` copies `src` from position K on, then ends `dst` with `'\0'` | forgets the `'\0'`, starts at 0 | K: the sender's code is the first K letters (2 or 3), on the wall chart | ★★★ |
| ★ | Compare two strings (the password) | `same(a, b)` walks both strings and returns 1 only if every letter matches up to `'\0'` | the whole loop | **meta-puzzle:** the five room results look up five letters in the codebook; together they make this PC's password | ★★★★ |

Why compare for the bonus, not reverse: Floor 3's bonus already read a row backwards. Comparing letter by letter
until `'\0'` uses every idea from the five rooms at once, and "the door asks for a password" closes the floor
naturally.

**Floor 3's lock was a character riddle (字谜).** For Floor 4 I propose the codebook instead: a table of numbers to
letters in the bonus room, which turns the five results into the password. It's the same kind of lock (find it,
decode it) but fits strings. If you'd rather keep a 字谜 lock as well, say so.

## Needs from the engine (in the design doc, §9)
Rooms 1, 4 and 5 change the array, so the interpreter must hand the changed array back to the game (a small, additive
change). Strings go into functions as zero-terminated `char` arrays.
