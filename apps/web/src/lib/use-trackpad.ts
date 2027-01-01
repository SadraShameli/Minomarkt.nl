import { useLocale } from 'next-intl';
import { type RefObject, useEffect, useEffectEvent } from 'react';

import { forwardOf } from '~/lib/i18n/forward';

const CARD_PUSH = 60;
const NEXT_CARD_PUSH = 600;
const QUIET = 160;

interface Steps {
    readonly canStep?: () => boolean;
    readonly onStep: (step: -1 | 1) => void;
}

export function useTrackpad(
    area: HTMLElement | RefObject<HTMLElement | null> | undefined,
    { canStep = () => true, onStep }: Steps,
): void {
    const forward = forwardOf(useLocale());
    const isMovable = useEffectEvent(canStep);
    const step = useEffectEvent(onStep);

    useEffect(() => {
        const element = area && 'current' in area ? area.current : area;
        if (!element) {
            return undefined;
        }
        let pushed = 0;
        let needed = CARD_PUSH;
        let rest = 0;
        const move = (event: WheelEvent) => {
            const { deltaX, deltaY } = event;
            if (Math.abs(deltaX) <= Math.abs(deltaY) || !isMovable()) {
                return;
            }
            event.preventDefault();
            window.clearTimeout(rest);
            rest = window.setTimeout(() => {
                pushed = 0;
                needed = CARD_PUSH;
            }, QUIET);
            pushed += deltaX * forward;
            if (Math.abs(pushed) < needed) {
                return;
            }
            step(pushed > 0 ? 1 : -1);
            pushed = 0;
            needed = NEXT_CARD_PUSH;
        };
        element.addEventListener('wheel', move, { passive: false });
        return () => {
            window.clearTimeout(rest);
            element.removeEventListener('wheel', move);
        };
    }, [area, forward]);
}
