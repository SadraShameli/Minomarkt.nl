import {
    type RefObject,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react';

import {
    followPage,
    onNextFrame,
    partsOf,
    sharesColumn,
    whenAtRest,
} from '~/lib/follow-page';
import { usePathname } from '~/lib/i18n/navigation';
import { pixelsOf } from '~/lib/pixels-of';
import { useInBrowser } from '~/lib/use-in-browser';

import {
    blockRegion,
    footerRegion,
    nextRetreat,
    type Region,
    RIVAL_LEAVES_AT,
    roomAbove,
    SHORTEST_STAY,
    startRetreat,
    type View,
    WHOLE_SCREEN,
} from './bar-rules';

type KnownTops = Map<Element, null | number>;

const NEARLY = 1;
const FOCUSED = ':focus-visible';
const FOOTER = '[data-site-footer]';
const KEEPS_BAR = '[data-bar-keeps]';
const RIVALS = '[data-bar-rival], main form:not([role="search"])';
const OPERATED = [
    'a[data-slot="button"]:not([data-variant="link"])',
    'button',
    'input',
    'label',
    'select',
    'summary',
    'textarea',
    '[role="checkbox"]',
    '[role="radio"]',
    '[role="switch"]',
    '[data-bar-clear]',
].join(', ');

function isStuck(part: HTMLElement): boolean {
    const { position, top } = getComputedStyle(part);

    return (
        position === 'sticky' &&
        part.getBoundingClientRect().top <= pixelsOf(top) + NEARLY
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

function operatedRegions(bar: HTMLElement): Region[] {
    const column = bar.getBoundingClientRect();
    const barTop = bar.offsetTop;
    const barBottom = barTop + bar.offsetHeight;
    const known: KnownTops = new Map();

    return partsOf(
        `main :is(${OPERATED})`,
        (part, box) =>
            part.offsetHeight > NEARLY &&
            sharesColumn(box, column) &&
            part.closest(KEEPS_BAR) === null,
    )
        .flatMap((part) => {
            const top = restingTop(part, known);

            return top === null
                ? []
                : [
                      {
                          from: top - barBottom,
                          to: top + part.offsetHeight - barTop,
                      },
                  ];
        })
        .filter(({ to }) => to > 0);
}

function readView(): View {
    const { innerHeight, scrollY } = window;
    const lowest = document.documentElement.scrollHeight - innerHeight;

    return {
        height: innerHeight,
        place: Math.min(Math.max(0, scrollY), lowest),
    };
}

function rivalRegions(): Region[] {
    return partsOf(RIVALS, (rival) => rival.closest(KEEPS_BAR) === null)
        .map((rival) =>
            blockRegion(
                rival.getBoundingClientRect(),
                window.innerHeight,
                RIVAL_LEAVES_AT,
            ),
        )
        .filter((region) => region !== null);
}

function pageEnds(): Region[] {
    const footer = document.querySelector(FOOTER);

    return footer
        ? [footerRegion(footer.getBoundingClientRect().top, window.innerHeight)]
        : [];
}

export function useBarRoom(
    bar: RefObject<HTMLElement | null>,
    holds: boolean,
): boolean | null {
    const pathname = usePathname();
    const isInBrowser = useInBrowser();
    const [isShown, setIsShown] = useState<boolean | null>(null);
    const retreat = useRef<null | ReturnType<typeof startRetreat>>(null);
    const operated = useRef<readonly Region[]>([]);

    const look = useEffectEvent(() => {
        const element = bar.current;
        if (!element) {
            return;
        }
        const { innerHeight, scrollY } = window;
        const room = roomAbove(
            [...rivalRegions(), ...pageEnds()],
            innerHeight,
            holds ? WHOLE_SCREEN : SHORTEST_STAY,
        );
        if (!holds) {
            const view = readView();
            const isFree = operated.current.every(
                ({ from, to }) => from >= scrollY || to <= scrollY,
            );
            retreat.current = nextRetreat(
                retreat.current ?? startRetreat(view),
                view,
                { isFree, roomAbove: room },
            );
        }
        const isAway = retreat.current?.isAway ?? false;
        setIsShown(
            (room > 0 && !isAway) || element.querySelector(FOCUSED) !== null,
        );
    });

    const measure = useEffectEvent(() => {
        const element = bar.current;
        operated.current = holds || !element ? [] : operatedRegions(element);
        look();
    });

    const leaveFocus = useEffectEvent(() => {
        const { activeElement } = document;
        if (
            activeElement instanceof HTMLElement &&
            bar.current?.contains(activeElement)
        ) {
            activeElement.blur();
        }
    });

    useEffect(() => {
        retreat.current = null;
        const opening = onNextFrame(() => measure());
        const looking = onNextFrame(() => look());
        const measuring = whenAtRest(() => measure());
        const stops = [
            followPage({
                hear: looking.plan,
                hearsInside: false,
                moves: ['scroll'],
            }),
            followPage({
                hear: () => leaveFocus(),
                hearsInside: false,
                moves: ['touchmove'],
            }),
            followPage({
                hear: () => {
                    looking.plan();
                    measuring.plan();
                },
                hearsInside: false,
                moves: ['resize'],
                seesLength: true,
            }),
            opening.cancel,
            looking.cancel,
            measuring.cancel,
        ];
        opening.plan();

        return () => {
            for (const stop of stops) {
                stop();
            }
        };
    }, [holds, pathname]);

    return isShown ?? (isInBrowser ? false : null);
}
