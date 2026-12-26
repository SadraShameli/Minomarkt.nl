const FILLED_LOGOS: readonly string[] = ['DHL'];

export function isFilledLogo(name: string): boolean {
    return FILLED_LOGOS.includes(name);
}
