import { isRepeatedPress, markBusy, Package } from '~/scripts/utils';

import { hasTokens, renewTokens } from './form-tokens';

enum SenderSelector {
    Busy = 'button[aria-busy="true"], a[aria-busy="true"]',
    Submit = 'button:not([type]), button[type="submit"]',
    Order = '.mino-action--order',
    Reorder = 'a[href*="action=mino_reorder"]',
}

const STOPPED_AFTER_MS = 30_000;
const STALE_AFTER_MS = 6 * 60 * 60 * 1000;

const releases = new Set<() => void>();
const sending = new WeakSet<HTMLFormElement>();
const renewed = new WeakSet<HTMLFormElement>();
let openedAt = Date.now();

export function hold(
    element: HTMLElement | null,
    onRelease?: () => void,
    packing = Package.Bag,
): () => void {
    const free = element ? markBusy(element, packing) : null;
    const release = (): void => {
        free?.();
        onRelease?.();
        releases.delete(release);
    };
    releases.add(release);
    window.setTimeout(release, STOPPED_AFTER_MS);

    return release;
}

function isStale(form: HTMLFormElement): boolean {
    return (
        Date.now() - openedAt > STALE_AFTER_MS &&
        !renewed.has(form) &&
        hasTokens(form)
    );
}

async function renewAndSend(
    form: HTMLFormElement,
    submitter: HTMLElement | null,
): Promise<void> {
    renewed.add(form);
    const free = submitter ? markBusy(submitter, Package.Letter) : null;
    try {
        await renewTokens(form);
    } finally {
        free?.();
        form.requestSubmit(submitter);
    }
}

document.addEventListener(
    'click',
    (event) => {
        if (
            (event.target instanceof Element &&
                event.target.closest(SenderSelector.Busy)) ||
            isRepeatedPress(event)
        ) {
            event.preventDefault();
            event.stopImmediatePropagation();
        }
    },
    true,
);

document.addEventListener('click', (event) => {
    const link =
        event.target instanceof Element
            ? event.target.closest<HTMLAnchorElement>(SenderSelector.Reorder)
            : null;
    if (
        link &&
        !event.defaultPrevented &&
        !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    ) {
        hold(link);
    }
});

document.addEventListener('submit', (event) => {
    const form = event.target;
    if (
        event.defaultPrevented ||
        !(form instanceof HTMLFormElement) ||
        form.method === 'dialog' ||
        form.target === '_blank'
    ) {
        return;
    }
    if (sending.has(form)) {
        event.preventDefault();

        return;
    }

    const submitter =
        event.submitter ??
        form.querySelector<HTMLElement>(SenderSelector.Submit);
    if (isStale(form)) {
        event.preventDefault();
        void renewAndSend(form, submitter);

        return;
    }

    sending.add(form);
    hold(
        submitter,
        () => sending.delete(form),
        submitter?.matches(SenderSelector.Order) === true
            ? Package.Bag
            : Package.Letter,
    );
});

window.addEventListener('pageshow', ({ persisted }) => {
    if (persisted) {
        openedAt = 0;
    }
    for (const release of releases) {
        release();
    }
});
