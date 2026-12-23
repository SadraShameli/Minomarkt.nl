const PAUSE_WITHOUT_IDLE_SIGNAL_MS = 200;

function waitForPause(run: () => void): void {
    if ('requestIdleCallback' in window) {
        window.requestIdleCallback(run);
    } else {
        setTimeout(run, PAUSE_WITHOUT_IDLE_SIGNAL_MS);
    }
}

export function whenQuiet(run: () => void): void {
    if (document.readyState === 'complete') {
        waitForPause(run);
    } else {
        window.addEventListener('load', () => waitForPause(run), {
            once: true,
        });
    }
}
