/* stations.ts  -  how a station name of data.ts STATIONS is said: the Chinese name and the English spelling,
   for the soft voice and its subtitle when a board shows a name. Pure. */

const NAMES: Record<string, [string, string]> = {
    /* Henan */
    GONGYI: ['巩义', 'Gongyi'],
    XINGYANG: ['荥阳', 'Xingyang'],
    YANSHI: ['偃师', 'Yanshi'],
    LUOYANG: ['洛阳', 'Luoyang'],
    MIANCHI: ['渑池', 'Mianchi'],
    LINGBAO: ['灵宝', 'Lingbao'],
    KAIFENG: ['开封', 'Kaifeng'],
    LANKAO: ['兰考', 'Lankao'],
    MINQUAN: ['民权', 'Minquan'],
    SHANGQIU: ['商丘', 'Shangqiu'],
    XINXIANG: ['新乡', 'Xinxiang'],
    WEIHUI: ['卫辉', 'Weihui'],
    HEBI: ['鹤壁', 'Hebi'],
    TANGYIN: ['汤阴', 'Tangyin'],
    ANYANG: ['安阳', 'Anyang'],
    PUYANG: ['濮阳', 'Puyang'],
    JIAOZUO: ['焦作', 'Jiaozuo'],
    CHANGGE: ['长葛', 'Changge'],
    XUCHANG: ['许昌', 'Xuchang'],
    LUOHE: ['漯河', 'Luohe'],
    QUESHAN: ['确山', 'Queshan'],
    MINGGANG: ['明港', 'Minggang'],
    XINYANG: ['信阳', 'Xinyang'],
    NANYANG: ['南阳', 'Nanyang'],
    ZHOUKOU: ['周口', 'Zhoukou'],
    /* the Longhai line */
    XUZHOU: ['徐州', 'Xuzhou'],
    WEINAN: ['渭南', 'Weinan'],
    XIAN: ['西安', "Xi'an"],
    BAOJI: ['宝鸡', 'Baoji'],
    TIANSHUI: ['天水', 'Tianshui'],
    LANZHOU: ['兰州', 'Lanzhou'],
    /* the Jingguang line */
    BEIJING: ['北京', 'Beijing'],
    HANDAN: ['邯郸', 'Handan'],
    WUHAN: ['武汉', 'Wuhan'],
    XIANNING: ['咸宁', 'Xianning'],
    CHANGSHA: ['长沙', 'Changsha'],
    ZHUZHOU: ['株洲', 'Zhuzhou'],
    HENGYANG: ['衡阳', 'Hengyang'],
    NANNING: ['南宁', 'Nanning'],
    /* farther off */
    JINAN: ['济南', 'Jinan'],
    HEFEI: ['合肥', 'Hefei'],
    YANAN: ['延安', "Yan'an"],
    DATONG: ['大同', 'Datong'],
};

/* the names with a recorded voice (src/floors/floor4/media/station-<PINYIN>.mp3): room 1's new names (data.ts SAID),
   the only names the floor says aloud */
const RECORDED = [
    'XIAN',
    'WUHAN',
    'JINAN',
    'HEFEI',
    'YANAN',
    'DATONG',
    /* Henan, and the Longhai and Jingguang lines (wave 16) */
    'GONGYI',
    'ANYANG',
    'LUOHE',
    'HEBI',
    'PUYANG',
    'YANSHI',
    'LANKAO',
    'WEIHUI',
    'XUZHOU',
    'BAOJI',
    'WEINAN',
    'HANDAN',
];

/* { zh: '延安', en: "Yan'an" } for 'YANAN'; an unknown name is spelled as it is */
export function stationName(pinyin: string): { zh: string; en: string } {
    const n = NAMES[pinyin.toUpperCase()];
    if (n) return { zh: n[0], en: n[1] };
    const en = pinyin.charAt(0).toUpperCase() + pinyin.slice(1).toLowerCase();
    return { zh: pinyin, en };
}

export const knownStations = (): string[] => Object.keys(NAMES);
export const recordedStations = (): string[] => [...RECORDED];
