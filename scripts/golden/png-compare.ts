import { PNG } from 'pngjs';

/* How different two screenshots are. The game keeps moving (dust, candle flicker, the clock hands), so two shots of the
   same room are never byte-identical. A pixel counts as different only if one of its colour channels moved by more
   than `channelTolerance` (out of 255); the shots match if the share of different pixels stays under the caller's limit. */

export interface PngDifference {
    sameSize: boolean;
    width: number;
    height: number;
    /** Pixels that differ by more than the channel tolerance. */
    differing: number;
    /** differing / all pixels (1 when the sizes differ). */
    ratio: number;
    /** The biggest single-channel change found anywhere, 0..255. */
    maxChannelChange: number;
    /** The average signed change of a colour channel over the whole picture (new minus saved), -255..255. Film grain and
        flicker go up and down and cancel out; a room that got a little lighter or darker everywhere does not, even
        though each of its pixels stays inside the channel tolerance and so hardly moves `ratio`. */
    meanShift: number;
    /** A PNG that paints each differing pixel red over a dimmed copy of the saved shot; null when the sizes differ. */
    diffImage: Buffer | null;
}

export function comparePng(saved: Buffer, now: Buffer, channelTolerance = 32): PngDifference {
    const a = PNG.sync.read(saved);
    const b = PNG.sync.read(now);
    if (a.width !== b.width || a.height !== b.height) {
        return {
            sameSize: false,
            width: b.width,
            height: b.height,
            differing: a.width * a.height,
            ratio: 1,
            maxChannelChange: 255,
            meanShift: 255,
            diffImage: null,
        };
    }
    const out = new PNG({ width: a.width, height: a.height });
    let differing = 0;
    let maxChannelChange = 0;
    let total = 0;
    for (let i = 0; i < a.data.length; i += 4) {
        let change = 0;
        for (let c = 0; c < 3; c++) {
            const signed = (b.data[i + c] ?? 0) - (a.data[i + c] ?? 0);
            total += signed;
            change = Math.max(change, Math.abs(signed));
        }
        maxChannelChange = Math.max(maxChannelChange, change);
        if (change > channelTolerance) {
            differing++;
            out.data[i] = 255;
            out.data[i + 1] = 0;
            out.data[i + 2] = 0;
        } else {
            out.data[i] = (a.data[i] ?? 0) >> 2;
            out.data[i + 1] = (a.data[i + 1] ?? 0) >> 2;
            out.data[i + 2] = (a.data[i + 2] ?? 0) >> 2;
        }
        out.data[i + 3] = 255;
    }
    return {
        sameSize: true,
        width: a.width,
        height: a.height,
        differing,
        ratio: differing / (a.width * a.height),
        maxChannelChange,
        meanShift: total / (a.width * a.height * 3),
        diffImage: PNG.sync.write(out),
    };
}
