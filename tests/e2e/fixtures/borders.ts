import type { BrowserContext } from '@playwright/test';

const MOLLIE = /(?:^|\.)mollie\.com$/;
const LOCAL_NAMES: ReadonlySet<string> = new Set([
    'localhost',
    '127.0.0.1',
    '[::1]',
]);

function isLocal(address: URL): boolean {
    return LOCAL_NAMES.has(address.hostname);
}

export async function keepInside(
    context: BrowserContext,
    visitorAddress: string,
): Promise<readonly string[]> {
    const refused: string[] = [];
    await context.route(/^https?:/, async (route) => {
        const request = route.request();
        const address = new URL(request.url());
        if (isLocal(address)) {
            await route.continue({
                headers: {
                    ...(await request.allHeaders()),
                    'x-forwarded-for': visitorAddress,
                },
            });
            return;
        }
        if (MOLLIE.test(address.hostname)) {
            await route.continue();
            return;
        }
        refused.push(address.origin);
        await route.abort('blockedbyclient');
    });
    await context.routeWebSocket(/^wss?:/, (socket) => {
        const address = new URL(socket.url());
        if (isLocal(address)) {
            socket.connectToServer();
            return;
        }
        refused.push(address.origin);
        void socket.close();
    });
    return refused;
}
