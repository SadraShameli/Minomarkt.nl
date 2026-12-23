const memory = new Map<string, string>();

export function readTab(key: string): string | null {
    try {
        return window.sessionStorage.getItem(key) ?? memory.get(key) ?? null;
    } catch {
        return memory.get(key) ?? null;
    }
}

export function writeTab(key: string, value: string): void {
    try {
        window.sessionStorage.setItem(key, value);
        memory.delete(key);
    } catch {
        memory.set(key, value);
    }
}

export function forgetTab(key: string): void {
    memory.delete(key);
    try {
        window.sessionStorage.removeItem(key);
    } catch {
        return;
    }
}
