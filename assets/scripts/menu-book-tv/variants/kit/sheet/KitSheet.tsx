import type { ReactNode } from 'react';

import clsx from 'clsx';
import { useRef } from 'react';

import { BoardTheme, useBoardTheme } from '~/scripts/menu-book-tv/board';
import { useFitScale } from '~/scripts/menu-book-tv/variants/kit/fit/useFitScale';

export function KitSheet({
    children,
    className,
}: {
    children: ReactNode;
    className: string;
}) {
    const dark = useBoardTheme() === BoardTheme.Dark;
    const rootRef = useRef<HTMLDivElement>(null);
    useFitScale(rootRef);

    return (
        <div
            className={clsx(
                'mino-tv-kit',
                dark && 'mino-tv-kit--dark',
                className,
            )}
            ref={rootRef}
        >
            {children}
        </div>
    );
}
