const SAME_SHAPE = 1.02;
const SHARP_ENOUGH = 0.7;
const DENSE_SCREEN = '(min-resolution: 2.25dppx)';
const WITH_CONDITION = /^(\([^)]*\))\s+(.+)$/;

interface Shown {
    readonly boxShape?: number | undefined;
    readonly photoShape?: number | undefined;
    readonly sizes: string;
}

function splitSizes(sizes: string): string[] {
    const parts: string[] = [];
    let part = '';
    let depth = 0;
    for (const letter of sizes) {
        if (letter === '(') {
            depth += 1;
        } else if (letter === ')') {
            depth -= 1;
        }
        if (letter === ',' && depth === 0) {
            parts.push(part);
            part = '';
        } else {
            part += letter;
        }
    }
    return [...parts, part].map((size) => size.trim());
}

function scale(size: string, factor: number): string {
    return factor === 1
        ? size
        : `calc(${Number(factor.toFixed(3))} * (${size}))`;
}

function sizesOnScreen(
    sizes: string,
    factor: number,
    screen?: string,
): string[] {
    return splitSizes(sizes).map((size) => {
        const [, condition, width = size] = WITH_CONDITION.exec(size) ?? [];
        const conditions = [screen, condition].filter(Boolean).join(' and ');
        return `${conditions} ${scale(width, factor)}`.trim();
    });
}

export function sizesFor({ boxShape, photoShape, sizes }: Shown): string {
    const crop =
        boxShape === undefined || photoShape === undefined
            ? 1
            : photoShape / boxShape;
    const factor = crop > SAME_SHAPE ? crop : 1;
    return [
        ...sizesOnScreen(sizes, factor * SHARP_ENOUGH, DENSE_SCREEN),
        ...sizesOnScreen(sizes, factor),
    ].join(', ');
}
