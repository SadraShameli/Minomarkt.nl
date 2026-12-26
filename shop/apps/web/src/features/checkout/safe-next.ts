const MOLLIE = /(?:^|\.)mollie\.com$/;
const WEB = ['http:', 'https:'];

export function safeNext(address: string, page: string): string | null {
    const own = new URL(page);
    if (!URL.canParse(address, own)) {
        return null;
    }
    const next = new URL(address, own);
    const isOwn = next.hostname === own.hostname;
    const isMollie =
        next.protocol === 'https:' && MOLLIE.test(next.hostname);
    return WEB.includes(next.protocol) && (isOwn || isMollie)
        ? next.toString()
        : null;
}
