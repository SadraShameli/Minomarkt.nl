import { onDemand } from '~/lib/on-demand';

const Uncaught = {
    Error: 'auto.browser.global_handlers.onerror',
    Rejection: 'auto.browser.global_handlers.onunhandledrejection',
} as const;
type Uncaught = (typeof Uncaught)[keyof typeof Uncaught];

interface KeptError {
    readonly thrown: unknown;
    readonly type: Uncaught;
}

const MOST_KEPT = 20;
const QUIET_WITHIN_MS = 3000;

const kept: KeptError[] = [];
const listening = new AbortController();
let goingTo: string | null = null;

const sentry = onDemand(async () => {
    const part = await import('./browser-sentry');
    part.startSentry(goingTo);
    listening.abort();
    return part;
});

async function sendKept(): Promise<void> {
    try {
        const { captureException } = await sentry.load();
        for (const { thrown, type } of kept.splice(0)) {
            captureException(thrown, { mechanism: { handled: false, type } });
        }
    } catch (error) {
        console.warn('The error reports could not load:', error);
    }
}

function keep(error: KeptError): void {
    if (kept.length < MOST_KEPT) {
        kept.push(error);
    }
    void sendKept();
}

async function quietPage(): Promise<void> {
    if (document.readyState !== 'complete') {
        await new Promise((resolve) => {
            window.addEventListener('load', resolve, { once: true });
        });
    }
    await new Promise((resolve) => {
        if ('requestIdleCallback' in window) {
            requestIdleCallback(resolve, { timeout: QUIET_WITHIN_MS });
        } else {
            setTimeout(resolve, 0);
        }
    });
}

export async function startBrowserReports(): Promise<void> {
    if (!process.env.NEXT_PUBLIC_SENTRY_DSN) {
        return;
    }
    const { signal } = listening;
    window.addEventListener(
        'error',
        ({ error, message }: ErrorEvent) => {
            keep({ thrown: error ?? message, type: Uncaught.Error });
        },
        { signal },
    );
    window.addEventListener(
        'unhandledrejection',
        ({ reason }) => {
            keep({ thrown: reason, type: Uncaught.Rejection });
        },
        { signal },
    );
    window.addEventListener('online', () => void sendKept(), { signal });
    await quietPage();
    await sendKept();
}

export function followRouterTransition(address: string, kind: string): void {
    goingTo = address;
    const part = sentry.read();
    part?.stopBeforePrivatePage(address);
    part?.captureRouterTransitionStart(address, kind);
}
