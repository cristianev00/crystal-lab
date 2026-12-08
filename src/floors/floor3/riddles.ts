/* riddles.ts  -  the lock on Clara's programme (Floor 3's bonus room): data only, no DOM, no three.js. The room's logic
   needs the answer and what it means (the solved message); its scene draws the riddle on the programme card and hangs the
   eight characters on the backdrop. */
import type { Bilingual } from '../../engine/contract.ts';

export interface Riddle {
    /* the answer is the first character; the other seven are traps built from the riddle's own parts */
    chars: string;
    zh: string;
    en: string;
    /* a step of thinking each, shown on the card after the curtain locks */
    hints: Bilingual[];
    mean: Bilingual;
}

/* the lock on her programme: a classic Chinese character riddle (字谜) with an "aha": the obvious reading is wrong and one
   step of thinking finds it. Each PC gets one; the first character in each list is the answer, the other seven are traps
   (夫 for 春雨绵绵, 龙 for 皇帝新装 …). Two hints each, shown on the card after the curtain locks (wrong guesses cost). */
export const RIDDLES: readonly Riddle[] = [
    /* harder 字谜, still with one clear aha each: the answer is the first character of `chars`, the other seven are traps
       built from the riddle's own parts */
    {
        chars: '一三人夫日二大天',
        zh: '春雨绵绵，妻独宿。',
        en: 'Endless spring rain; the wife sleeps alone.',
        hints: [
            {
                zh: '春雨绵绵：看不见太阳。把“春”里的“日”去掉，剩下什么？',
                en: 'Endless rain: no sun. Take 日 out of 春: what is left?',
            },
            {
                zh: '剩下“三人”。妻子独自睡，丈夫不在：再把“夫”拿走。',
                en: 'That leaves 三 and 人. The wife sleeps alone, her husband is away: take 夫 away too.',
            },
        ],
        mean: { zh: '她这一生，只为一首歌', en: 'one life, one song' },
    },
    {
        chars: '袭龙衣装帝皇新裳',
        zh: '皇帝新装。',
        en: 'The emperor’s new clothes.',
        hints: [
            {
                zh: '古时候，皇帝被叫做“真（？）天子”。是哪种动物？',
                en: 'In old China the emperor was the true ___ son of heaven. Which animal?',
            },
            { zh: '“龙”在上，“衣”在下。', en: '龙 on top, 衣 below.' },
        ],
        mean: {
            zh: '她的歌声像一阵风，袭过整个音乐厅',
            en: 'her song sweeps through the whole hall like a gust of wind',
        },
    },
    {
        chars: '秋禾火林炎和种灯',
        zh: '一边绿，一边红；一边喜风，一边喜雨。',
        en: 'Green on one side, red on the other; one loves wind, one loves rain.',
        hints: [
            {
                zh: '绿的、喜欢雨的，是田里的什么？红的、喜欢风的呢？',
                en: 'Green and loves rain: what grows in the fields? Red and loves wind: what is it?',
            },
            { zh: '禾 + 火。', en: '禾 (the crop) + 火 (fire).' },
        ],
        mean: { zh: '她的最后一场音乐会，在一个秋天的晚上', en: 'her last concert was on an autumn evening' },
    },
    {
        chars: '秦春秋禾三夫奉泰',
        zh: '半部春秋。',
        en: 'Half of “Spring and Autumn”.',
        hints: [
            {
                zh: '别想历史书：取“春”的一半，再取“秋”的一半。',
                en: 'Not the history book: take half of 春 and half of 秋.',
            },
            { zh: '“春”的上半部，加上“秋”的左边“禾”。', en: 'The top of 春, plus 禾, the left side of 秋.' },
        ],
        mean: {
            zh: '“秦”和“琴”同音：她的琴，她的歌',
            en: '秦 sounds like 琴, qín, the instrument: her piano, her song',
        },
    },
];
