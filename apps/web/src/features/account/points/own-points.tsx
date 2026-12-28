'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { ReactNode } from 'react';

import { useOwnList } from '~/features/account/list/use-own-list';
import { OwnList, type OwnListTexts } from '~/features/account/list/own-list';
import { ownPoints } from '~/features/account/queries';

import { LivePizza } from './live-pizza';
import { POINTS } from './points-address';
import { PointsOpening } from './points-opening';
import { PointsTable, type TableTexts } from './points-table';
import type { ShownPoints } from './shown-points';

export type KnownPoints = Pick<ShownPoints, 'conditions' | 'opening'>;

interface OwnPointsProps {
    readonly known: KnownPoints;
    readonly owner: Id;
}

export function OwnPointsOpening({
    children,
    earning,
    known,
    order,
    owner,
}: OwnPointsProps & {
    readonly children: ReactNode;
    readonly earning: string;
    readonly order: string;
}) {
    const { data } = useOwnList(ownPoints, owner, POINTS);
    const { opening } = data ?? known;

    return (
        <PointsOpening
            earning={earning}
            opening={opening}
            order={order}
            pizza={<LivePizza slices={opening.slices}>{children}</LivePizza>}
        />
    );
}

export function OwnConditions({ known, owner }: OwnPointsProps) {
    const { data } = useOwnList(ownPoints, owner, POINTS);

    return (data ?? known).conditions;
}

export function OwnHistory({
    fault,
    none,
    owner,
    texts,
}: {
    readonly fault: ReactNode;
    readonly none: ReactNode;
    readonly owner: Id;
    readonly texts: OwnListTexts & { readonly table: TableTexts };
}) {
    const { answeredHere, data } = useOwnList(ownPoints, owner, POINTS);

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
            {data && data.entries.length > 0 && (
                <PointsTable
                    balance={data.balance}
                    entries={data.entries}
                    texts={texts.table}
                    worth={data.worth}
                />
            )}
        </OwnList>
    );
}
