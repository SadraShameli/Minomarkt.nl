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

export function cleanPath(path: string): string {
    const parts = path
        .toLowerCase()
        .split('/')
        .filter((part) => part !== '');
    const slash = parts.at(-1)?.includes('.') ? '' : '/';
    return parts.length === 0 ? '/' : `/${parts.join('/')}${slash}`;
}

export function pathOf(segments: readonly string[]): string {
    return `/${segments.join('/')}/`;
}
