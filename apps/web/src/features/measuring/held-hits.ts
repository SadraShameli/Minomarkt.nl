const HIT_PATH = '/g/collect';
const CLARITY_HOST = '.clarity.ms';
const NOTHING = 204;

let isHolding = false;
let isGuarded = false;

function isHit(address: string): boolean {
    const url = URL.parse(address, window.location.href);
    return (
        url !== null &&
        (url.pathname.endsWith(HIT_PATH) || url.hostname.endsWith(CLARITY_HOST))
    );
}

function guardRequests(): void {
    const send = window.fetch.bind(window);
    const guarded = (
        request: RequestInfo | URL,
        options?: RequestInit,
    ): Promise<Response> => {
        const address = request instanceof Request ? request.url : request;
        return isHolding && isHit(String(address))
            ? Promise.resolve(new Response(null, { status: NOTHING }))
            : send(request, options);
    };
    window.fetch = Object.assign(guarded, {
        preconnect: window.fetch.preconnect,
    });
    if ('sendBeacon' in navigator) {
        const beacon = navigator.sendBeacon.bind(navigator);
        navigator.sendBeacon = (address, content) =>
            (isHolding && isHit(String(address))) || beacon(address, content);
    }
}

export function holdHits(holds: boolean): void {
    isHolding = holds;
    if (holds && !isGuarded) {
        isGuarded = true;
        guardRequests();
    }
}
