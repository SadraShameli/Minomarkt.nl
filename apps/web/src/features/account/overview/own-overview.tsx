'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import { useQuery } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import type { ReactNode } from 'react';

import { Arrived } from '~/components/motion/enter';
import { lateOverview, ownOverview } from '~/features/account/queries';
import { useAskedAgain, useLiveView } from '~/lib/query/handed-over';

import type { NoOrders } from './next-pickup';
import type { PanelsAround } from './overview-panels';

function useOverview(owner: Id) {
    const overview = ownOverview(owner, useLocale());
    const { data } = useQuery({ ...overview, ...useAskedAgain() });
    return useLiveView(overview.queryKey, data, lateOverview);
}

export function LiveFirstOrder({
    beat,
    children,
    none,
    owner,
}: {
    readonly beat: number;
    readonly children: ReactNode;
    readonly none: NoOrders;
    readonly owner: Id;
}) {
    const live = useOverview(owner);

    return live === null ? (
        children
    ) : (
        <Arrived>
            <live.view.FirstOrder
                beat={beat}
                first={live.answer.first}
                none={none}
            />
        </Arrived>
    );
}

export function LiveOverview({
    around,
    children,
    owner,
}: {
    readonly around: PanelsAround;
    readonly children: ReactNode;
    readonly owner: Id;
}) {
    const live = useOverview(owner);

    return live === null ? (
        children
    ) : (
        <Arrived>
            <live.view.OverviewPanels around={around} shown={live.answer} />
        </Arrived>
    );
}
