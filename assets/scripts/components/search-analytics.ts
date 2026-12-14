import { Ga4Event, on, pushEvent } from '~/scripts/utils';

const MIN_TERM_LENGTH = 2;
const SETTLE_DELAY_MS = 1200;

let settleTimer: number | undefined;
let lastReported = '';

function report(term: string): void {
    if (term === lastReported) {
        return;
    }

    lastReported = term;
    pushEvent(Ga4Event.Search, { search_term: term });
}

on('mino:search:performed', ({ term }) => {
    window.clearTimeout(settleTimer);
    const normalized = term.toLowerCase();
    if (normalized.length < MIN_TERM_LENGTH) {
        lastReported = '';

        return;
    }

    settleTimer = window.setTimeout(() => report(normalized), SETTLE_DELAY_MS);
});
