import clsx from 'clsx';

import type { Business } from '~/scripts/menu-book-tv/menu';

import { useLabels, MenuLabel } from '~/scripts/menu-book-tv/menu';

export function OpeningHours({
    business,
    stacked = false,
}: {
    business: Business;
    stacked?: boolean;
}) {
    const labels = useLabels();
    const groups = business.openingGroups;
    if (groups.length === 0) {
        return null;
    }

    return (
        <div
            className={clsx(
                'mino-tv-hours',
                stacked && 'mino-tv-hours--stacked',
            )}
        >
            <p className="mino-tv-hours__title">
                {labels.text(MenuLabel.OpeningHours)}
            </p>
            <div className="mino-tv-hours__groups">
                {groups.map((group, index) => (
                    <div
                        className={clsx(
                            'mino-tv-hours__group',
                            index === 0 && 'mino-tv-hours__group--first',
                        )}
                        key={group.name}
                    >
                        <span className="mino-tv-hours__name">
                            {group.name}
                        </span>
                        <span className="mino-tv-hours__rows">
                            {business.rows(group).map((row) => (
                                <span
                                    className="mino-tv-hours__row"
                                    key={row.days}
                                >
                                    <span className="mino-tv-hours__days">
                                        {row.days}
                                    </span>
                                    <span className="mino-tv-hours__time">
                                        {row.hours}
                                    </span>
                                </span>
                            ))}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}
