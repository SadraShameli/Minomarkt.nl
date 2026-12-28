import {
    type MouseEvent,
    type PointerEvent,
    type RefObject,
    useEffect,
    useRef,
} from 'react';

import { HOVER_CLOSES_MS, HOVER_OPENS_MS } from './hover-times';
import {
    closeList,
    closeListFromOutside,
    isListOpen,
    turnList,
} from './open-list';

const MOUSE = 'mouse';

export function useOpensOnHover(
    button: RefObject<HTMLButtonElement | null>,
    list: RefObject<HTMLElement | null>,
) {
    const isByHover = useRef(false);
    const timer = useRef(0);

    useEffect(() => () => window.clearTimeout(timer.current), []);

    useEffect(
        () =>
            button.current && list.current
                ? closeListFromOutside(button.current, list.current)
                : undefined,
        [button, list],
    );

    const isClosed = (): boolean =>
        list.current !== null && !isListOpen(list.current);
    const close = (): void => {
        if (list.current) {
            closeList(list.current);
        }
    };

    const plan = (change: () => void, wait: number): void => {
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(change, wait);
    };
    const enter = ({ pointerType }: PointerEvent): void => {
        if (pointerType !== MOUSE) {
            return;
        }
        plan(() => {
            if (isClosed()) {
                button.current?.click();
                isByHover.current = true;
            }
        }, HOVER_OPENS_MS);
    };
    const leave = (): void => {
        plan(() => {
            if (isByHover.current) {
                isByHover.current = false;
                close();
            }
        }, HOVER_CLOSES_MS);
    };
    const keepOpen = (event: MouseEvent): void => {
        window.clearTimeout(timer.current);
        if (isByHover.current) {
            event.preventDefault();
            isByHover.current = false;
        } else if (list.current) {
            turnList(list.current);
        }
    };
    const forget = (): void => {
        if (isClosed()) {
            isByHover.current = false;
        }
    };
    const hover = { onPointerEnter: enter, onPointerLeave: leave };

    return {
        buttonProps: { ...hover, onClick: keepOpen },
        close,
        listProps: { ...hover, onToggle: forget },
    };
}
