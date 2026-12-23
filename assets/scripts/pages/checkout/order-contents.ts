import { foldDetails } from '~/scripts/utils';

const WIDE_QUERY = '(min-width: 1001px)';
const READY = 'minoFoldReady';

export class OrderContents {
    public constructor(summary: HTMLElement, contents: HTMLDetailsElement) {
        const wide = window.matchMedia(WIDE_QUERY);
        contents.open = wide.matches;
        contents.dataset[READY] = '';
        foldDetails([contents]);
        wide.addEventListener('change', ({ matches }) => {
            contents.open = matches;
        });
        new ResizeObserver(() => {
            summary.style.setProperty(
                '--summary-height',
                `${String(summary.offsetHeight)}px`,
            );
        }).observe(summary);
    }
}
