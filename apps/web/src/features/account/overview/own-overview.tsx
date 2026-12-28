'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import { useQuery } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import type { ReactNode } from 'react';

import { Panel, PanelTone } from '~/components/page/panels';
import { ownOverview } from '~/features/account/queries';
import { useAskedAgain } from '~/lib/query/handed-over';

import { FirstOrder, type NoOrdersTexts } from './next-pickup';
import { RecentOrders, type RecentTexts } from './recent-orders';
import { type TileDrawings, Tiles, type TileTexts } from './tiles';

function useOverview(owner: Id) {
    return useQuery({
        ...ownOverview(owner, useLocale()),
        ...useAskedAgain(),
    }).data;
}

export function OwnFirstOrder({
    beat,
    owner,
    picture,
    texts,
}: {
    readonly beat: number;
    readonly owner: Id;
    readonly picture: ReactNode;
    readonly texts: NoOrdersTexts;
}) {
    const overview = useOverview(owner);

    return (
        overview && (
            <FirstOrder
                beat={beat}
                first={overview.first}
                picture={picture}
                texts={texts}
            />
        )
    );
}

interface OwnOverviewProps {
    readonly children: ReactNode;
    readonly claim: ReactNode;
    readonly drawings: TileDrawings;
    readonly owner: Id;
    readonly recent: RecentTexts;
    readonly tiles: TileTexts;
    readonly title: string;
}

export function OwnOverview({
    children,
    claim,
    drawings,
    owner,
    recent,
    tiles,
    title,
}: OwnOverviewProps) {
    const overview = useOverview(owner);
    if (overview === undefined) {
        return null;
    }
    const hasOrders = overview.recent.length > 0;

    return (
        <>
            <Panel tone={PanelTone.Light}>
                <h2 className="sr-only">{title}</h2>
                {overview.hasClaim && claim}
                <Tiles
                    drawings={drawings}
                    shown={overview.tiles}
                    texts={tiles}
                />
                {!hasOrders && children}
            </Panel>
            {hasOrders && (
                <Panel>
                    <RecentOrders orders={overview.recent} texts={recent} />
                    {children}
                </Panel>
            )}
        </>
    );
}
