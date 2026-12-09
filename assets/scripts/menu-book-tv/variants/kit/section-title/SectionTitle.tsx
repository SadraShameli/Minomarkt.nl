import type { ReactNode } from 'react';

import clsx from 'clsx';

export function SectionTitle({
    aside,
    intro,
    nowrap = false,
    rule = false,
    title,
}: {
    aside?: ReactNode;
    intro?: string;
    nowrap?: boolean;
    rule?: boolean;
    title: string;
}) {
    return (
        <div
            className={clsx(
                'mino-tv-section-title',
                nowrap && 'mino-tv-section-title--nowrap',
            )}
        >
            <h2 className="mino-tv-section-title__heading">
                <span
                    className="mino-tv-section-title__text"
                    data-mino-tv-fit-name={nowrap || undefined}
                >
                    {title}
                </span>
                {rule && (
                    <span
                        aria-hidden="true"
                        className="mino-tv-section-title__rule"
                    />
                )}
                {aside && (
                    <span className="mino-tv-section-title__aside">
                        {aside}
                    </span>
                )}
            </h2>
            {intro && <p className="mino-tv-section-title__intro">{intro}</p>}
        </div>
    );
}
