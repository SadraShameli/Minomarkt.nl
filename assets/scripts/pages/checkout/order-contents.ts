import { foldDetails, holdPlace } from '~/scripts/utils';

const BESIDE_QUERY = '(min-width: 62.5625em)';
const FOLDING_MS = 600;

function bindPlace(summary: HTMLElement): void {
    const { nextElementSibling: payment, previousElementSibling: pickup } =
        summary;
    const beside = window.matchMedia(BESIDE_QUERY);
    const place = (): void => {
        const before = beside.matches ? payment : pickup;
        if (before && before.nextElementSibling !== summary) {
            before.after(summary);
        }
    };
    place();
    beside.addEventListener('change', place);
}

export function bindOrderContents(
    summary: HTMLElement,
    contents: HTMLDetailsElement,
): void {
    bindPlace(summary);
    const toggle = contents.querySelector('summary');
    toggle?.addEventListener('click', () => {
        holdPlace({ box: summary, duration: FOLDING_MS, find: () => toggle });
    });
    foldDetails([contents]);
}
