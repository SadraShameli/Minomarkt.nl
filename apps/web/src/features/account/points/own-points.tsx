'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { ReactNode } from 'react';

import { Arrived } from '~/components/motion/enter';
import { OwnList, type OwnListTexts } from '~/features/account/list/own-list';
import { useOwnList } from '~/features/account/list/use-own-list';
import { latePoints, ownPoints } from '~/features/account/queries';
import { useLiveView } from '~/lib/query/handed-over';
import { useLoadedAhead } from '~/lib/use-idle';

import { LivePizza } from './live-pizza';
import { POINTS } from './points-address';
import type { TableTexts } from './points-table';
import type { ShownPoints } from './shown-points';

export type KnownPoints = Pick<ShownPoints, 'conditions' | 'opening'>;

interface LivePointsProps {
    readonly children: ReactNode;
    readonly owner: Id;
}

function usePoints(owner: Id) {
    const list = useOwnList(ownPoints, owner, POINTS);
    return {
        ...list,
        live: useLiveView(list.shownKey, list.data, latePoints),
    };
}

export function LiveOpening({
    children,
    earning,
    order,
    owner,
    pizza,
}: LivePointsProps & {
    readonly earning: string;
    readonly order: string;
    readonly pizza: ReactNode;
}) {
    const { live } = usePoints(owner);

    return live === null ? (
        children
    ) : (
        <Arrived>
            <live.view.PointsOpening
                earning={earning}
                opening={live.answer.opening}
                order={order}
                pizza={
                    <LivePizza slices={live.answer.opening.slices}>
                        {pizza}
                    </LivePizza>
                }
            />
        </Arrived>
    );
}

export function LiveConditions({ children, owner }: LivePointsProps) {
    return usePoints(owner).data?.conditions ?? children;
}

export function OwnHistory({
    children,
    fault,
    none,
    owner,
    texts,
}: LivePointsProps & {
    readonly fault: ReactNode;
    readonly none: ReactNode;
    readonly texts: OwnListTexts & { readonly table: TableTexts };
}) {
    const { answeredHere, data, live } = usePoints(owner);
    useLoadedAhead(latePoints.load);

    return data?.list.hasNone ? (
        none
    ) : (
        <OwnList
            address={POINTS}
            answeredHere={answeredHere}
            className="mt-4 desktop:mt-10"
            fault={fault}
            list={data?.list}
            texts={texts}
        >
            {data &&
                data.entries.length > 0 &&
                (live ? (
                    <live.view.PointsTable
                        balance={live.answer.balance}
                        entries={live.answer.entries}
                        texts={texts.table}
                        worth={live.answer.worth}
                    />
                ) : (
                    children
                ))}
        </OwnList>
    );
}
