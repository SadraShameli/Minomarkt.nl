const UNIT = /px$/;

export function pixelsOf(length: string): number {
    return Number(length.replace(UNIT, ''));
}
