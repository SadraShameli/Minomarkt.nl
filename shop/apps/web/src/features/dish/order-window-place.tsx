'use client';

import { usePathname } from 'next/navigation';
import {
    Fragment,
    useEffect,
    useRef,
    useSyncExternalStore,
} from 'react';

import { closeWindow, followWindow, readWindow } from './open-window';
import { OrderWindow } from './order-window';
import { WindowSkeleton } from './window-skeleton';

export function OrderWindowPlace() {
    const opened = useSyncExternalStore(followWindow, readWindow, () => null);
    const page = usePathname();

    const lastPage = useRef(page);

    useEffect(() => {
        if (lastPage.current !== page) {
            lastPage.current = page;
            closeWindow();
        }
    }, [page]);

    return (
        <OrderWindow
            isOpen={opened?.isOpen ?? false}
            onClose={closeWindow}
            opener={opened?.opener ?? null}
            startAt={opened?.startAt}
        >
            <Fragment key={opened?.number}>
                {opened?.content ?? <WindowSkeleton />}
            </Fragment>
        </OrderWindow>
    );
}
