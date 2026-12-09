import type { ReactNode } from 'react';

import clsx from 'clsx';

export function SizeHeader({
    children,
    columns,
    ruled = false,
}: {
    children?: ReactNode;
    columns: readonly string[];
    ruled?: boolean;
}) {
    return (
        <div className={clsx('mino-tv-sizes', ruled && 'mino-tv-sizes--ruled')}>
            <span className="mino-tv-sizes__start">{children}</span>
            <span className="mino-tv-sizes__labels">
                {columns.map((column) => (
                    <span className="mino-tv-sizes__label" key={column}>
                        {column.replace(/\s+/g, '')}
                    </span>
                ))}
            </span>
        </div>
    );
}
