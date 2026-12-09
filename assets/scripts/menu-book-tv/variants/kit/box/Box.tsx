import type { ReactNode } from 'react';

import clsx from 'clsx';

export function Box({
    aside = false,
    children,
    className,
    raised = false,
}: {
    aside?: boolean;
    children: ReactNode;
    className?: string;
    raised?: boolean;
}) {
    return (
        <div
            className={clsx(
                'mino-tv-box',
                aside && 'mino-tv-box--aside',
                raised && 'mino-tv-box--raised',
                className,
            )}
        >
            {children}
        </div>
    );
}
