import {
    type Edges,
    HEADER,
    keyboardHeight,
    partsOf,
    sharesColumn,
} from '~/lib/follow-page';
import { pixelsOf } from '~/lib/pixels-of';

export interface MessageRoom {
    readonly floor: number;
    readonly height: number;
}

interface Measured {
    readonly height: number;
    readonly host: HTMLElement | null;
    readonly lift: number;
    readonly own: HTMLElement;
}

const GAP = 12;
const USUAL_HEIGHT = 100;
const LIFT = { most: 120, step: 12 } as const;
const PROBE_STEP = 18;

const WINDOWS = ['dialog', 'alert-dialog', 'drawer', 'sheet'];
const OPEN_WINDOW = WINDOWS.map(
    (name) => `[data-slot="${name}-content"][data-open]`,
).join(', ');
const WINDOW_FEET = [
    ...WINDOWS.map((name) => `[data-slot="${name}-footer"]`),
    '[data-messages-above]',
].join(', ');
const PAGE_OBSTACLES =
    '[data-messages-above], [data-consent-notice], main :is(input, select, textarea):focus';
const BARS = '[data-messages-above="bar"]';
const CONTROL =
    'a, button, input, select, textarea, summary, label, [role="button"]';

export function openWindow(): HTMLElement | null {
    return (
        [...document.querySelectorAll<HTMLElement>(OPEN_WINDOW)].at(-1) ?? null
    );
}

export function floorClearOf(
    boxes: readonly Edges[],
    lowest: number,
    height: number,
    screenHeight: number,
): number {
    const obstacles = boxes
        .filter(({ top }) => top > GAP)
        .map(({ bottom, top }) => ({
            from: screenHeight - bottom,
            to: screenHeight - top,
        }))
        .toSorted((one, other) => one.from - other.from);
    let floor = lowest;
    for (const { from, to } of obstacles) {
        if (to > floor && from < floor + height) {
            floor = to + GAP;
        }
    }

    return floor;
}

function restingBox(element: HTMLElement): Edges {
    const { bottom, left, right, top } = element.getBoundingClientRect();
    if (getComputedStyle(element).position !== 'fixed') {
        return { bottom, left, right, top };
    }

    return {
        bottom: element.offsetTop + element.offsetHeight,
        left,
        right,
        top: element.offsetTop,
    };
}

function standingBoxes(
    root: ParentNode,
    selector: string,
    column: Edges,
): Edges[] {
    return partsOf(
        selector,
        (part, box) =>
            sharesColumn(box, column) &&
            part.checkVisibility({ visibilityProperty: !part.matches(BARS) }),
        root,
    )
        .map(restingBox)
        .filter(({ bottom, top }) => bottom > top);
}

function restOf(own: HTMLElement): number {
    return pixelsOf(getComputedStyle(own).scrollPaddingBottom) || 0;
}

export function floorOfBars(own: HTMLElement): number {
    const keyboard = keyboardHeight();
    const rest = restOf(own);
    const floor = floorClearOf(
        standingBoxes(document, BARS, own.getBoundingClientRect()),
        Math.max(rest, keyboard > 0 ? keyboard + GAP : 0),
        USUAL_HEIGHT,
        window.innerHeight,
    );

    return floor > rest ? Math.round(floor) : 0;
}

export function measureRoom({
    height,
    host,
    lift,
    own,
}: Measured): MessageRoom {
    const column = own.getBoundingClientRect();
    const screenHeight = window.innerHeight;
    const keyboard = keyboardHeight();
    const floor = floorClearOf(
        standingBoxes(
            host ?? document,
            host ? WINDOW_FEET : PAGE_OBSTACLES,
            column,
        ),
        Math.max(restOf(own), lift, keyboard > 0 ? keyboard + GAP : 0),
        height,
        screenHeight,
    );
    const ceiling = host
        ? 0
        : Math.max(
              0,
              ...standingBoxes(document, HEADER, column).map(
                  ({ bottom }) => bottom,
              ),
          );

    return {
        floor: Math.round(floor),
        height: Math.round(screenHeight - floor - ceiling - GAP),
    };
}

function isInText(control: Element): boolean {
    return (
        control instanceof HTMLAnchorElement &&
        (getComputedStyle(control).display === 'inline' ||
            control.querySelector('img') !== null)
    );
}

function coversControl(own: HTMLElement, x: number, y: number): boolean {
    const control = document
        .elementsFromPoint(x, y)
        .find((element) => !own.contains(element) && element.closest('main'))
        ?.closest(CONTROL);

    return control !== null && control !== undefined && !isInText(control);
}

function pointsBetween(start: number, end: number): number[] {
    const steps = Math.max(1, Math.ceil((end - start) / PROBE_STEP));

    return Array.from(
        { length: steps + 1 },
        (_, step) => start + ((end - start) * step) / steps,
    );
}

export function floorClearOfControls(
    own: HTMLElement,
    height: number,
    floor: number,
): number {
    const { left, right } = own.getBoundingClientRect();
    const columns = pointsBetween(
        Math.max(0, left - GAP),
        Math.min(right + GAP, document.documentElement.clientWidth - 1),
    );
    const isClearAt = (lift: number): boolean => {
        const bottom = window.innerHeight - floor - lift;

        return pointsBetween(
            bottom - height - GAP,
            Math.min(bottom + GAP, window.innerHeight - 1),
        ).every((y) => columns.every((x) => !coversControl(own, x, y)));
    };
    for (let lift = 0; lift <= LIFT.most; lift += LIFT.step) {
        if (isClearAt(lift)) {
            return floor + lift;
        }
    }

    return floor;
}
