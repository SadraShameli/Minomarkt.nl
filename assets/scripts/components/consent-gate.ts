import {
    ConsentKind,
    emit,
    isMapAllowed,
    isRefused,
    onChoiceSaved,
    savedChoice,
    whenAllowed,
} from '~/scripts/utils';

const HELD_SCRIPT = 'script[type="text/plain"][data-mino-consent-needs]';
const TAG_MANAGER_STATISTICS_EVENT = 'cmplz_event_statistics';

function release(held: HTMLScriptElement): void {
    const script = document.createElement('script');
    if (held.src) {
        script.src = held.src;
    }
    script.textContent = held.textContent;
    held.replaceWith(script);
}

function releaseScripts(kind: ConsentKind): void {
    for (const held of document.querySelectorAll<HTMLScriptElement>(
        HELD_SCRIPT,
    )) {
        if (held.dataset.minoConsentNeeds === String(kind)) {
            release(held);
        }
    }
}

function followOrderOrigin(): void {
    if (isRefused(ConsentKind.Statistics)) {
        window.wc_order_attribution?.setOrderTracking?.(false);
    }
}

whenAllowed(ConsentKind.Marketing, () => releaseScripts(ConsentKind.Marketing));
if (!window.minoTags?.hasSecretAddress) {
    whenAllowed(ConsentKind.Statistics, () => {
        releaseScripts(ConsentKind.Statistics);
        (window.dataLayer ??= []).push({ event: TAG_MANAGER_STATISTICS_EVENT });
    });
}
onChoiceSaved(followOrderOrigin);
followOrderOrigin();

let knownChoice = JSON.stringify(savedChoice());
onChoiceSaved(() => {
    knownChoice = JSON.stringify(savedChoice());
});

function followOtherTabs(): void {
    const choice = savedChoice();
    if (choice && JSON.stringify(choice) !== knownChoice) {
        emit('mino:consent:saved', choice);
    }
}

document.addEventListener('visibilitychange', followOtherTabs);
window.addEventListener('pageshow', ({ persisted }) => {
    followOtherTabs();
    if (persisted && isMapAllowed()) {
        emit('mino:map:allowed', {});
    }
});
