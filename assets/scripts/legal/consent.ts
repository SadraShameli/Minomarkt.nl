import { fold } from '~/scripts/utils';

const SELECTORS = {
    container: '.cmplz-manage-consent-container',
    category: '.cmplz-category',
    description: '.cmplz-description',
} as const;

function foldDescription(description: HTMLElement): void {
    const box = description.closest<HTMLElement>(SELECTORS.category);
    if (!box) {
        return;
    }
    fold({
        box,
        opens: !description.hidden,
        show: (visible) => {
            description.style.setProperty(
                'display',
                visible ? 'block' : 'none',
                'important',
            );
        },
        settle: () => {
            description.style.removeProperty('display');
        },
    });
}

export function initConsent(page: HTMLElement): void {
    const container = page.querySelector(SELECTORS.container);
    if (!container) {
        return;
    }
    new MutationObserver((changes) => {
        for (const { target } of changes) {
            if (
                target instanceof HTMLElement &&
                target.matches(SELECTORS.description)
            ) {
                foldDescription(target);
            }
        }
    }).observe(container, { attributeFilter: ['hidden'], subtree: true });
}
