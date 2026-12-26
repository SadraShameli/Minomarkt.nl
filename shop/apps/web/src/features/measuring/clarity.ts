import { pushToDataLayer } from './connect';

const START_EVENT = 'cmplz_event_statistics';

declare global {
    interface Window {
        clarity?: (...command: unknown[]) => void;
    }
}

let isStarted = false;

export function startClarity(): void {
    if (!isStarted) {
        isStarted = true;
        pushToDataLayer({ event: START_EVENT });
    }
}

export function stopClarity(): void {
    if (typeof window.clarity === 'function') {
        window.clarity('consentv2', {
            ad_Storage: 'denied',
            analytics_Storage: 'denied',
        });
        window.clarity('stop');
    }
}
