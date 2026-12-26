export function visitorAddress(headers: Headers): string | null {
    return headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || null;
}
