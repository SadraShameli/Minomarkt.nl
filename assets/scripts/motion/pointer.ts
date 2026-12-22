import { MOTION_QUERY } from '~/scripts/utils';

const MOUSE_QUERY = '(hover: hover) and (pointer: fine)';

export function onMouseArrival(
    root: HTMLElement,
    selector: string,
    arrive: (element: HTMLElement) => void,
): void {
    const mouse = window.matchMedia(MOUSE_QUERY);
    const motion = window.matchMedia(MOTION_QUERY);
    root.addEventListener('pointerover', ({ relatedTarget, target }) => {
        if (!mouse.matches || !motion.matches || !(target instanceof Element)) {
            return;
        }

        let element = target.closest<HTMLElement>(selector);
        while (
            element &&
            !(relatedTarget instanceof Node && element.contains(relatedTarget))
        ) {
            arrive(element);
            element =
                element.parentElement?.closest<HTMLElement>(selector) ?? null;
        }
    });
}
