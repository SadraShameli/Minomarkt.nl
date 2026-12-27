const SAME_SHAPE = 1.02;
const WITH_CONDITION = /^(\([^)]*\))\s+(.+)$/;

interface Shown {
    readonly boxShape?: number | undefined;
    readonly isLazy: boolean;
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

function enlarge(size: string, factor: number): string {
    const [, condition, width] = WITH_CONDITION.exec(size) ?? [];
    const larger = `calc(${Number(factor.toFixed(3))} * (${width ?? size}))`;
    return condition === undefined ? larger : `${condition} ${larger}`;
}

export function sizesFor({
    boxShape,
    isLazy,
    photoShape,
    sizes,
}: Shown): string {
    const crop =
        boxShape === undefined || photoShape === undefined
            ? 1
            : photoShape / boxShape;
    if (crop > SAME_SHAPE) {
        return splitSizes(sizes)
            .map((size) => enlarge(size, crop))
            .join(', ');
    }
    return isLazy ? `auto, ${sizes}` : sizes;
}
