import { EntranceEffect, enterFoldContent } from '~/scripts/motion';
import { fold, MOTION_QUERY } from '~/scripts/utils';

import { initSwitchCrumbs } from './switch-crumbs';

const SELECTORS = {
    container: '.cmplz-manage-consent-container',
    category: '.cmplz-category',
    description: '.cmplz-description',
    label: '.cmplz-label',
} as const;

function foldDescription(description: HTMLElement): void {
    const box = description.closest<HTMLElement>(SELECTORS.category);
    if (!box) {
        return;
    }
    const opens = !description.hidden;
    fold({
        box,
        opens,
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
    if (opens && window.matchMedia(MOTION_QUERY).matches) {
        enterFoldContent([...description.children]);
    }
}

function markChoices(container: Element): void {
    for (const category of container.querySelectorAll<HTMLElement>(
        `${SELECTORS.category}:not([data-mino-enter])`,
    )) {
        category.dataset.minoEnter = EntranceEffect.Choice;
        for (const label of category.querySelectorAll<HTMLElement>(
            SELECTORS.label,
        )) {
            label.dataset.minoSwitch = '';
        }
    }
}

export function initConsent(page: HTMLElement): void {
    const container = page.querySelector(SELECTORS.container);
    if (!container) {
        return;
    }
    markChoices(container);
    new MutationObserver(() => markChoices(container)).observe(container, {
        childList: true,
        subtree: true,
    });
    initSwitchCrumbs(container);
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
