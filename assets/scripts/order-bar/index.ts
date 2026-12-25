import { ScrollRetreat } from '~/scripts/utils';

import { BarWay } from './bar-way';
import {
    blockRegion,
    type EdgeAbove,
    footerRegion,
    footerTop,
    type Region,
} from './regions';

export { BarWay } from './bar-way';
export { hasControlIn } from './covered';
export { blockRegion, footerRegion, footerTop, isInside } from './regions';

enum BarSelector {
    Bar = '[data-mino-order-bar]',
    Retreating = '[data-mino-bar-retreats]',
    Rival = '[data-mino-bar-rival], main form[data-mino-form-check]',
    Footer = '.mino-footer',
}

const HIDDEN_CLASS = 'mino-order-bar--hidden';
const RIVAL_LEAVES_AT = 0.35;

function regionsOf(footer: HTMLElement, edgeAbove: EdgeAbove): Region[] {
    const rivals = [...document.querySelectorAll(BarSelector.Rival)]
        .map((rival) => blockRegion(rival, RIVAL_LEAVES_AT))
        .filter((region) => region !== null);

    return [...rivals, footerRegion(edgeAbove(footer))];
}

function leaveFocusOnSwipe(bar: HTMLElement): void {
    window.addEventListener(
        'touchmove',
        () => {
            const { activeElement } = document;
            if (
                activeElement instanceof HTMLElement &&
                bar.contains(activeElement)
            ) {
                activeElement.blur();
            }
        },
        { passive: true },
    );
}

export function initOrderBar(
    edgeAbove: EdgeAbove = footerTop,
    held: HTMLElement | null = null,
): void {
    const bar = document.querySelector<HTMLElement>(BarSelector.Bar);
    const footer = document.querySelector<HTMLElement>(BarSelector.Footer);
    if (!bar || !footer) {
        return;
    }
    const retreat = bar.matches(BarSelector.Retreating)
        ? new ScrollRetreat(held)
        : null;
    leaveFocusOnSwipe(bar);
    new BarWay(bar, {
        isAway: () => retreat?.read() ?? false,
        regions: () => regionsOf(footer, edgeAbove),
        show: (isShown) => bar.classList.toggle(HIDDEN_CLASS, !isShown),
    });
}
