'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { DepositMode } from '@minomarkt/shared/values/order';
import { type ReactNode, useState } from 'react';

import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { OwnList, type OwnListTexts } from '~/features/account/list/own-list';
import { useOwnList } from '~/features/account/list/use-own-list';
import { loadSavedList, ownSavedList } from '~/features/account/queries';
import { useLoadedAhead } from '~/lib/use-idle';

import { SavedPlace, SavedTiles } from './saved-place';

const SAVED = accountAddress(AccountSection.Saved);

interface OwnSavedProps {
    readonly depositMode: DepositMode;
    readonly empty: ReactNode;
    readonly fault: ReactNode;
    readonly owner: Id;
    readonly texts: OwnListTexts;
}

export function OwnSaved({
    depositMode,
    empty,
    fault,
    owner,
    texts,
}: OwnSavedProps) {
    const { answeredHere, data } = useOwnList(ownSavedList, owner, SAVED);
    useLoadedAhead(loadSavedList);
    const [dishIds, setDishIds] = useState<readonly Id[]>(data?.dishIds ?? []);
    if (data && data.dishIds !== dishIds) {
        setDishIds(data.dishIds);
    }

    return (
        <SavedPlace dishIds={dishIds} empty={empty} owner={owner}>
            {data?.list.hasNone ? (
                empty
            ) : (
                <OwnList
                    address={SAVED}
                    answeredHere={answeredHere}
                    fault={fault}
                    heading={<h2 />}
                    list={data?.list}
                    texts={texts}
                >
                    {data && data.dishes.length > 0 && (
                        <SavedTiles
                            depositMode={depositMode}
                            dishes={data.dishes}
                        />
                    )}
                </OwnList>
            )}
        </SavedPlace>
    );
}
