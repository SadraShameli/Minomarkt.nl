import { ScrollRetreat } from '~/scripts/utils';

import { BarWay } from './bar-way';
import { operatedRegions } from './operated';
import {
    blockRegion,
    type EdgeAbove,
    footerRegion,
    footerTop,
    type Region,
} from './regions';

export { BarWay } from './bar-way';
export { liftClearOfControls } from './covered';
export { footerRegion, footerTop, fromBlockOn, isInside } from './regions';

enum BarSelector {
    Bar = '[data-mino-order-bar]',
    Holding = '[data-mino-bar-holds]',
    Retreating = '[data-mino-bar-retreats]',
    Rival = '[data-mino-bar-rival], main form[data-mino-form-check]',
    Footer = '.mino-footer',
}

const HIDDEN_CLASS = 'mino-order-bar--hidden';
const RIVAL_LEAVES_AT = 0.35;
const WHOLE_SCREEN = 1;

function regionsOf(rivals: readonly Element[]): Region[] {
    return rivals
        .map((rival) => blockRegion(rival, RIVAL_LEAVES_AT))
        .filter((region) => region !== null);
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
    const holds = bar.matches(BarSelector.Holding);
    let rivals: readonly Element[] = [];
    leaveFocusOnSwipe(bar);
    new BarWay(bar, {
        isAway: (place) => retreat?.read(place) ?? false,
        measure: () => {
            rivals = [...document.querySelectorAll(BarSelector.Rival)];

            return holds || held ? [] : operatedRegions(bar);
        },
        regions: () => [
            ...regionsOf(rivals),
            footerRegion(edgeAbove(footer)),
            ...(held && retreat
                ? [{ from: retreat.end - window.scrollY, to: Infinity }]
                : []),
        ],
        ...(holds ? { shortestStay: WHOLE_SCREEN } : {}),
        show: (isShown) => bar.classList.toggle(HIDDEN_CLASS, !isShown),
    });
}
