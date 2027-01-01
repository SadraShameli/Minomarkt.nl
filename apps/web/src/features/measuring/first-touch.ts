const TOUCHES = ['keydown', 'pointerdown', 'scroll'] as const;
const LONGEST_WAIT_MS = 4000;
const CAMPAIGN = /^(?:utm_|gclid$|gbraid$|wbraid$|fbclid$|msclkid$)/;

function comesFromCampaign(): boolean {
    return [...new URLSearchParams(window.location.search).keys()].some(
        (name) => CAMPAIGN.test(name),
    );
}

export function afterFirstTouch(start: () => void): () => void {
    const stopped = new AbortController();
    const options = {
        capture: true,
        passive: true,
        signal: stopped.signal,
    };
    let timer = 0;
    const startIn = (milliseconds: number): void => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
            stopped.abort();
            start();
        }, milliseconds);
    };
    const touch = (): void => startIn(0);

    if (comesFromCampaign()) {
        touch();
    } else {
        startIn(LONGEST_WAIT_MS);
        for (const name of TOUCHES) {
            window.addEventListener(name, touch, options);
        }
    }

    return () => {
        stopped.abort();
        window.clearTimeout(timer);
    };
}
