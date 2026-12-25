import { BAR_GAP, restingBox, sharesColumn } from '~/scripts/card-pile';

import { joined, type Region } from './regions';

const TAKEN =
    'main :is(h1, h2, h3, a, button, input, select, textarea, summary, label, .woocommerce-Price-amount, [data-mino-bar-clear], [data-mino-bar-whole])';
const KEEPS_BAR = '[data-mino-bar-keeps]';
const PICTURE = 'img, picture';
const EDGE = 1;

type KnownTops = Map<Element, null | number>;

function isInText(part: HTMLElement): boolean {
    return (
        part instanceof HTMLAnchorElement &&
        getComputedStyle(part).display === 'inline' &&
        part.querySelector(PICTURE) === null
    );
}

function isStuck(part: HTMLElement): boolean {
    const { position, top } = getComputedStyle(part);

    return (
        position === 'sticky' &&
        part.getBoundingClientRect().top <= parseFloat(top) + EDGE
    );
}

function insideTop(parent: HTMLElement, known: KnownTops): null | number {
    const answer = known.get(parent);
    if (answer !== undefined) {
        return answer;
    }
    const top = isStuck(parent) ? null : restingTop(parent, known);
    const inside = top === null ? null : top + parent.clientTop;
    known.set(parent, inside);

    return inside;
}

function restingTop(part: HTMLElement, known: KnownTops): null | number {
    const { offsetParent } = part;
    const above =
        offsetParent instanceof HTMLElement
            ? insideTop(offsetParent, known)
            : 0;

    return above === null ? null : above + part.offsetTop;
}

export function takenRegions(bar: HTMLElement): Region[] {
    const box = restingBox(bar);
    const column = { left: box.left - BAR_GAP, right: box.right + BAR_GAP };
    const known: KnownTops = new Map();

    const regions = [...document.querySelectorAll<HTMLElement>(TAKEN)]
        .filter(
            (part) =>
                part.offsetHeight > EDGE &&
                sharesColumn(column, part.getBoundingClientRect()) &&
                part.closest(KEEPS_BAR) === null &&
                !isInText(part),
        )
        .flatMap((part) => {
            const top = restingTop(part, known);

            return top === null
                ? []
                : [
                      {
                          from: top - box.bottom - BAR_GAP,
                          to: top + part.offsetHeight - box.top + BAR_GAP,
                      },
                  ];
        })
        .filter(({ to }) => to > 0);

    return joined(regions);
}
