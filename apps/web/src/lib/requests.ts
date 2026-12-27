export const PRIVATE_HEADERS = {
    'cache-control': 'no-store',
    'referrer-policy': 'no-referrer',
} as const;

const READING_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD']);

export function isReading(method: string): boolean {
    return READING_METHODS.has(method);
}
