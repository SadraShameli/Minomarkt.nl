import type { ReactNode } from 'react';

import { Panel, PanelTone } from '~/components/page/panels';

import { RecentOrders, type RecentTexts } from './recent-orders';
import type { ShownOverview } from './shown-overview';
import { type TileDrawings, Tiles, type TileTexts } from './tiles';

export interface PanelsAround {
    readonly claim: ReactNode;
    readonly drawings: TileDrawings;
    readonly recent: RecentTexts;
    readonly signOut: ReactNode;
    readonly tiles: TileTexts;
    readonly title: string;
}

export function OverviewPanels({
    around: { claim, drawings, recent, signOut, tiles, title },
    shown,
}: {
    readonly around: PanelsAround;
    readonly shown: ShownOverview;
}) {
    const hasOrders = shown.recent.length > 0;

    return (
        <>
            <Panel tone={PanelTone.Light}>
                <h2 className="sr-only">{title}</h2>
                {shown.hasClaim && claim}
                <Tiles drawings={drawings} shown={shown.tiles} texts={tiles} />
                {!hasOrders && signOut}
            </Panel>
            {hasOrders && (
                <Panel>
                    <RecentOrders orders={shown.recent} texts={recent} />
                    {signOut}
                </Panel>
            )}
        </>
    );
}
