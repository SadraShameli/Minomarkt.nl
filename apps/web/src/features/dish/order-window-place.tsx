'use client';

import { Fragment, useEffect, useRef, useSyncExternalStore } from 'react';

import { usePathname } from '~/lib/i18n/navigation';
import { isShown } from '~/lib/is-shown';
import { useMove } from '~/lib/moving';
import { usePart } from '~/lib/on-demand';

import {
    closeWindow,
    followWindow,
    OPENER_MARK,
    readWindow,
} from './open-window';
import { orderWindow } from './order-window-part';

const OPENER = `[${OPENER_MARK}]`;

export function OrderWindowPlace() {
    const opened = useSyncExternalStore(followWindow, readWindow, () => null);
    const loaded = usePart(orderWindow);
    const page = usePathname();
    const move = useMove();
    const isAwaited = opened?.isOpen === true && loaded === null;

    const lastPage = useRef(page);

    useEffect(() => {
        if (lastPage.current !== page) {
            lastPage.current = page;
            closeWindow();
        }
    }, [page]);

    useEffect(() => {
        const openers = [...document.querySelectorAll(OPENER)];
        if (openers.some(isShown)) {
            orderWindow.load().catch(() => undefined);
        }
    }, [page]);

    useEffect(() => {
        if (isAwaited) {
            move(async () => {
                await orderWindow.load().catch(() => undefined);
            });
        }
    }, [isAwaited, move]);

    return (
        loaded && (
            <loaded.OrderWindow
                isOpen={opened?.isOpen ?? false}
                onClose={closeWindow}
                opener={opened?.opener ?? null}
                startAt={opened?.startAt}
            >
                {opened?.content && (
                    <Fragment key={opened.number}>{opened.content}</Fragment>
                )}
            </loaded.OrderWindow>
        )
    );
}
