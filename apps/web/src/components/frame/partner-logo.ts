const FILLED_LOGOS: ReadonlySet<string> = new Set(['DHL']);

export function isFilledLogo(name: string): boolean {
    return FILLED_LOGOS.has(name);
}
