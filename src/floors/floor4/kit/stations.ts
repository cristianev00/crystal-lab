/* stations.ts  -  how a station name of data.ts STATIONS is said: the Chinese name and the English spelling,
   for the soft voice and its subtitle when a board shows a name. Pure. */

const NAMES: Record<string, [string, string]> = {
    BEIJING: ['北京', 'Beijing'],
    NANJING: ['南京', 'Nanjing'],
    XIAN: ['西安', "Xi'an"],
    WUHAN: ['武汉', 'Wuhan'],
    CHENGDU: ['成都', 'Chengdu'],
    TIANJIN: ['天津', 'Tianjin'],
    XIAMEN: ['厦门', 'Xiamen'],
    LANZHOU: ['兰州', 'Lanzhou'],
    QINGDAO: ['青岛', 'Qingdao'],
    SUZHOU: ['苏州', 'Suzhou'],
    GUILIN: ['桂林', 'Guilin'],
    KUNMING: ['昆明', 'Kunming'],
    HARBIN: ['哈尔滨', 'Harbin'],
    DALIAN: ['大连', 'Dalian'],
    HAIKOU: ['海口', 'Haikou'],
    JINAN: ['济南', 'Jinan'],
    HEFEI: ['合肥', 'Hefei'],
    FUZHOU: ['福州', 'Fuzhou'],
    NANNING: ['南宁', 'Nanning'],
    CHANGSHA: ['长沙', 'Changsha'],
    SHANGHAI: ['上海', 'Shanghai'],
    HANGZHOU: ['杭州', 'Hangzhou'],
    KAIFENG: ['开封', 'Kaifeng'],
    LUOYANG: ['洛阳', 'Luoyang'],
    DATONG: ['大同', 'Datong'],
    BAOTOU: ['包头', 'Baotou'],
    LHASA: ['拉萨', 'Lhasa'],
    ZHUHAI: ['珠海', 'Zhuhai'],
    TAIYUAN: ['太原', 'Taiyuan'],
    YANAN: ['延安', "Yan'an"],
    GUIYANG: ['贵阳', 'Guiyang'],
    DONGGUAN: ['东莞', 'Dongguan'],
    ZHOUKOU: ['周口', 'Zhoukou'],
    ZHAOTONG: ['昭通', 'Zhaotong'],
    NANCHANG: ['南昌', 'Nanchang'],
};

/* { zh: '延安', en: "Yan'an" } for 'YANAN'; an unknown name is spelled as it is */
export function stationName(pinyin: string): { zh: string; en: string } {
    const n = NAMES[pinyin.toUpperCase()];
    if (n) return { zh: n[0], en: n[1] };
    const en = pinyin.charAt(0).toUpperCase() + pinyin.slice(1).toLowerCase();
    return { zh: pinyin, en };
}

export const knownStations = (): string[] => Object.keys(NAMES);
