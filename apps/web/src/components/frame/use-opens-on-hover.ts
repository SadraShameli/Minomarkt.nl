import {
    type MouseEvent,
    type PointerEvent,
    type RefObject,
    useEffect,
    useRef,
} from 'react';

import { HOVER_CLOSES_MS, HOVER_OPENS_MS } from './hover-times';

const MOUSE = 'mouse';
const OPEN = ':popover-open';

export function useOpensOnHover(
    button: RefObject<HTMLButtonElement | null>,
    list: RefObject<HTMLElement | null>,
) {
    const isByHover = useRef(false);
    const timer = useRef(0);

    useEffect(() => () => window.clearTimeout(timer.current), []);

    const plan = (change: () => void, wait: number): void => {
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(change, wait);
    };
    const enter = ({ pointerType }: PointerEvent): void => {
        if (pointerType !== MOUSE) {
            return;
        }
        plan(() => {
            if (list.current?.matches(OPEN) === false) {
                button.current?.click();
                isByHover.current = true;
            }
        }, HOVER_OPENS_MS);
    };
    const leave = (): void => {
        plan(() => {
            if (isByHover.current) {
                list.current?.hidePopover();
            }
        }, HOVER_CLOSES_MS);
    };
    const keepOpen = (event: MouseEvent): void => {
        window.clearTimeout(timer.current);
        if (isByHover.current) {
            event.preventDefault();
            isByHover.current = false;
        }
    };
    const forget = (): void => {
        if (list.current?.matches(OPEN) === false) {
            isByHover.current = false;
        }
    };
    const hover = { onPointerEnter: enter, onPointerLeave: leave };

    return {
        buttonProps: { ...hover, onClick: keepOpen },
        listProps: { ...hover, onToggle: forget },
    };
}
