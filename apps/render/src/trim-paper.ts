const MILLIMETRES_PER_INCH = 25.4;
const PIXELS_PER_INCH = 96;
const POINTS_PER_PIXEL = 72 / PIXELS_PER_INCH;
const PAPER = /\/MediaBox \[0 0 [\d.]+ ([\d.]+)\]/g;

interface PaperSize {
    readonly heightMm: number;
    readonly widthMm: number;
}

function paintedPoints(millimetres: number): number {
    const pixels = (millimetres / MILLIMETRES_PER_INCH) * PIXELS_PER_INCH;
    return Math.floor(pixels) * POINTS_PER_PIXEL;
}

function justUnder(points: number): number {
    return (Math.ceil(points * 10) - 1) / 10;
}

function shortNumber(points: number): string {
    return points.toFixed(1).replace(/^0\./, '.');
}

export function trimPaper(
    pdf: Uint8Array,
    { heightMm, widthMm }: PaperSize,
): Uint8Array {
    const trimmed = Buffer.from(pdf);
    const right = justUnder(paintedPoints(widthMm));
    for (const found of trimmed.toString('latin1').matchAll(PAPER)) {
        const [text, height] = found;
        const top = Number(height);
        const bottom = top - justUnder(paintedPoints(heightMm));
        const edges = [bottom, right, top].map(shortNumber).join(' ');
        const paper = `/MediaBox [0 ${edges}]`;
        if (paper.length <= text.length) {
            trimmed.write(paper.padEnd(text.length), found.index, 'latin1');
        }
    }
    return trimmed;
}
