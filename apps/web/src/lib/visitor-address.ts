export const UNKNOWN_VISITOR = 'unknown';

export function visitorAddress(headers: Headers): string | null {
    const address = headers.get('x-forwarded-for')?.split(',').at(-1)?.trim();
    return (address ?? '') || null;
}
