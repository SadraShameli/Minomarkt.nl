export function decodePath(path: string): string | null {
    try {
        return decodeURIComponent(path);
    } catch {
        return null;
    }
}

export function isUnder(path: string, parent: string): boolean {
    return path === parent || path.startsWith(`${parent}/`);
}
