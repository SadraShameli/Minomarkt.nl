import { foldDetails } from '~/scripts/utils';

export class OrderContents {
    public constructor(summary: HTMLElement, contents: HTMLDetailsElement) {
        foldDetails([contents]);
        new ResizeObserver(() => {
            summary.style.setProperty(
                '--summary-height',
                `${String(summary.offsetHeight)}px`,
            );
        }).observe(summary);
    }
}
