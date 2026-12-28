export function urlOf(address: string, base?: string): URL | null {
    try {
        return new URL(address, base);
    } catch {
        return null;
    }
}
