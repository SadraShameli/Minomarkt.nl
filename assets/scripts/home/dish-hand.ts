import { followFinger, isSwiped, onSwipe } from '~/scripts/card-pile/swipe';

interface Hand {
    drag: (distance: number) => void;
    letGo: () => void;
    step: (direction: number) => void;
}

const SWIPE_SHARE = 0.6;
const WIDEST_SWIPE = 420;
const TRACKPAD_REACH = 40;
const TRACKPAD_QUIET = 160;

export function moveByHand(
    area: HTMLElement,
    resting: HTMLElement,
    { drag, letGo, step }: Hand,
): void {
    const isFree = (target: EventTarget | null): boolean =>
        !(target instanceof Node && resting.contains(target));
    let pushed = 0;
    let quiet = 0;

    onSwipe(area, {
        drag: (_, distance) => drag(followFinger(distance)),
        finds: (target) => (isFree(target) ? area : null),
        release: (_, distance, speed) => {
            const width = Math.min(
                WIDEST_SWIPE,
                area.offsetWidth * SWIPE_SHARE,
            );
            if (isSwiped(distance, speed, width)) {
                step(-Math.sign(distance));
            }
            letGo();
        },
        takesMouse: true,
    });
    area.addEventListener(
        'wheel',
        (event) => {
            const { deltaX, deltaY, target } = event;
            if (Math.abs(deltaX) <= Math.abs(deltaY) || !isFree(target)) {
                return;
            }

            event.preventDefault();
            const before = Math.abs(pushed);
            pushed += deltaX;
            if (before < TRACKPAD_REACH && Math.abs(pushed) >= TRACKPAD_REACH) {
                step(Math.sign(pushed));
            }
            window.clearTimeout(quiet);
            quiet = window.setTimeout(() => {
                pushed = 0;
            }, TRACKPAD_QUIET);
        },
        { passive: false },
    );
}
