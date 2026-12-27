import type { Id } from '@minomarkt/shared/shapes/basics';
import type { DepositMode } from '@minomarkt/shared/values/order';

import { DrawingName } from '~/components/drawings';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { List, ListResults } from '~/components/page/list';
import { ListBar } from '~/components/page/list-bar';
import { ListEmpty } from '~/components/page/list-empty';
import { ListStatus } from '~/components/page/list-status';
import { Pager } from '~/components/page/pager';
import { Panel, PanelTone } from '~/components/page/panels';

import { AccountEmpty } from '../frame/account-empty';
import { AccountFrame } from '../frame/account-frame';
import { AccountListFault } from '../frame/list-fault';
import { AccountSection } from '../frame/sections';
import { SignOutOnPhone } from '../frame/sign-out';
import {
    clearLabel,
    emptyAdvice,
    type SavedList,
    savedListAddress,
    SavedParameter,
} from './saved-list';
import { SavedPlace, SavedTiles } from './saved-place';

interface SavedPageProps {
    readonly depositMode: DepositMode;
    readonly dishIds: readonly Id[];
    readonly list: SavedList;
    readonly showsPoints: boolean;
}

const EVERYTHING = savedListAddress({});

function SavedResults({
    depositMode,
    list,
}: Pick<SavedPageProps, 'depositMode' | 'list'>) {
    const { choices, dishes, pages, question, total } = list;

    return (
        <>
            <Enter effect={EntranceEffect.Rise}>
                <ListBar
                    choices={{
                        items: choices,
                        label: 'Soort',
                        parameter: SavedParameter.Kind,
                    }}
                    search={{
                        parameter: SavedParameter.Search,
                        placeholder: 'Zoek in je verlanglijst',
                        value: question.word,
                    }}
                    url={EVERYTHING}
                />
            </Enter>
            <Enter effect={EntranceEffect.Rise}>
                <ListStatus
                    clearLabel={clearLabel(question)}
                    count={total === 1 ? '1 gerecht' : `${total} gerechten`}
                    isClearShown={question.kind !== '' || question.word !== ''}
                    url={EVERYTHING}
                />
            </Enter>
            <ListResults>
                {dishes.length > 0 ? (
                    <SavedTiles depositMode={depositMode} dishes={dishes} />
                ) : (
                    <ListEmpty
                        clearLabel={clearLabel(question)}
                        heading={<h2 />}
                        text={emptyAdvice(question)}
                        title="Geen gerechten gevonden"
                        url={EVERYTHING}
                    />
                )}
                <Pager
                    addresses={Array.from({ length: pages }, (_, place) =>
                        savedListAddress({ ...question, page: place + 1 }),
                    )}
                    current={question.page}
                    label="Paginering van je verlanglijst"
                />
            </ListResults>
        </>
    );
}

export function SavedPage({
    depositMode,
    dishIds,
    list,
    showsPoints,
}: SavedPageProps) {
    const empty = (
        <AccountEmpty
            drawing={DrawingName.AccountPizza}
            title="Je verlanglijst is nog leeg."
        />
    );

    return (
        <AccountFrame section={AccountSection.Saved} showsPoints={showsPoints}>
            <Panel tone={PanelTone.Light}>
                <List>
                    <SavedPlace dishIds={dishIds} empty={empty}>
                        {list.isEmpty ? (
                            empty
                        ) : (
                            <SavedResults depositMode={depositMode} list={list} />
                        )}
                    </SavedPlace>
                </List>
                <SignOutOnPhone />
            </Panel>
        </AccountFrame>
    );
}

export function SavedPageFault({
    address,
    showsPoints,
}: Pick<SavedPageProps, 'showsPoints'> & { readonly address: string }) {
    return (
        <AccountFrame section={AccountSection.Saved} showsPoints={showsPoints}>
            <Panel tone={PanelTone.Light}>
                <AccountListFault address={address} />
                <SignOutOnPhone />
            </Panel>
        </AccountFrame>
    );
}
