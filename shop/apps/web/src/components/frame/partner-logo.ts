const FILLED_LOGOS: readonly string[] = new Set(['DHL']);

export function isFilledLogo(name: string): boolean {
    return FILLED_LOGOS.has(name);
}
