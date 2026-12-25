import { restingBox, sharesColumn } from '~/scripts/card-pile';

import type { Region } from './regions';

const OPERATED =
    'main :is(button, input, select, textarea, summary, label, .mino-action, [data-mino-list-choice], [data-mino-bar-clear])';
const KEEPS_BAR = '[data-mino-bar-keeps]';
const EDGE = 1;

type KnownTops = Map<Element, null | number>;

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

export function operatedRegions(bar: HTMLElement): Region[] {
    const box = restingBox(bar);
    const column = { left: box.left, right: box.right };
    const known: KnownTops = new Map();

    return [...document.querySelectorAll<HTMLElement>(OPERATED)]
        .filter(
            (part) =>
                part.offsetHeight > EDGE &&
                sharesColumn(column, part.getBoundingClientRect()) &&
                part.closest(KEEPS_BAR) === null,
        )
        .flatMap((part) => {
            const top = restingTop(part, known);

            return top === null
                ? []
                : [
                      {
                          from: top - box.bottom,
                          to: top + part.offsetHeight - box.top,
                      },
                  ];
        })
        .filter(({ to }) => to > 0);
}
