import { ConsentKind, isRefused, onChoiceSaved } from '~/scripts/utils';

function measure(): void {
    if (!isRefused(ConsentKind.Statistics)) {
        void import('./web-vitals');
    }
}

if (document.readyState === 'complete') {
    measure();
} else {
    window.addEventListener('load', measure, { once: true });
}
onChoiceSaved(measure);
