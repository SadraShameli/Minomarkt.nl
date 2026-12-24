import { PILE } from './values';

export interface Swiper {
    drag: (card: Element, distance: number) => void;
    finds: (target: Element) => Element | null;
    release: (card: Element, distance: number, speed: number) => void;
    takesMouse?: boolean;
}

interface Hold {
    card: Element;
    id: number;
    isMoving: boolean;
    trail: { time: number; x: number }[];
    x: number;
    y: number;
}

const TRAIL = 5;
const CLICK_MS = 60;

function speedOf(trail: Hold['trail']): number {
    const first = trail[0];
    const last = trail.at(-1);

    return first && last && last.time > first.time
        ? (last.x - first.x) / (last.time - first.time)
        : 0;
}

export function followFinger(distance: number): number {
    const { most, softness } = PILE.swipe;

    return (
        Math.sign(distance) *
        most *
        (1 - Math.exp(-Math.abs(distance) / softness))
    );
}

export function isSwiped(
    distance: number,
    speed: number,
    width: number,
): boolean {
    const { enough, speed: fast } = PILE.swipe;

    return (
        Math.abs(distance) > width * enough ||
        (Math.abs(speed) > fast && Math.sign(speed) === Math.sign(distance))
    );
}

export function onSwipe(
    area: HTMLElement,
    { drag, finds, release, takesMouse = false }: Swiper,
    signal?: AbortSignal,
): void {
    let hold: Hold | null = null;
    const options = signal ? { signal } : {};

    const ignoreClick = (): void => {
        const ignoring = new AbortController();
        area.addEventListener(
            'click',
            (event) => {
                event.preventDefault();
                event.stopPropagation();
            },
            { capture: true, signal: ignoring.signal },
        );
        window.setTimeout(() => ignoring.abort(), CLICK_MS);
    };
    const end = (event: PointerEvent): void => {
        if (event.pointerId !== hold?.id) {
            return;
        }
        const { card, isMoving, trail, x } = hold;
        hold = null;
        if (!isMoving) {
            return;
        }
        ignoreClick();
        if (event.type === 'pointercancel') {
            release(card, 0, 0);
        } else {
            release(card, event.clientX - x, speedOf(trail));
        }
    };

    area.addEventListener(
        'pointerdown',
        (event) => {
            const card =
                (event.pointerType !== 'mouse' ||
                    (takesMouse && event.button === 0)) &&
                event.isPrimary &&
                event.target instanceof Element
                    ? finds(event.target)
                    : null;
            hold = card && {
                card,
                id: event.pointerId,
                isMoving: false,
                trail: [],
                x: event.clientX,
                y: event.clientY,
            };
        },
        options,
    );
    area.addEventListener(
        'pointermove',
        (event) => {
            if (event.pointerId !== hold?.id) {
                return;
            }
            const distance = event.clientX - hold.x;
            if (!hold.isMoving) {
                if (Math.abs(distance) < PILE.swipe.start) {
                    return;
                }
                if (Math.abs(event.clientY - hold.y) > Math.abs(distance)) {
                    hold = null;

                    return;
                }
                hold.isMoving = true;
                area.setPointerCapture(event.pointerId);
            }
            hold.trail = [
                ...hold.trail.slice(1 - TRAIL),
                { time: event.timeStamp, x: event.clientX },
            ];
            drag(hold.card, distance - Math.sign(distance) * PILE.swipe.start);
        },
        options,
    );
    area.addEventListener('pointerup', end, options);
    area.addEventListener('pointercancel', end, options);
    if (takesMouse) {
        area.addEventListener(
            'dragstart',
            (event) => event.preventDefault(),
            options,
        );
    }
}
