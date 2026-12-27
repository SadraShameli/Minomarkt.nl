import type { Id } from '@minomarkt/shared/shapes/basics';
import type { DepositMode } from '@minomarkt/shared/values/order';

import { useTranslations } from 'next-intl';

import { DrawingName } from '~/components/drawings/names';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { List, ListResults } from '~/components/page/list';
import { ListBar } from '~/components/page/list-bar';
import { ListEmpty } from '~/components/page/list-empty';
import { ListStatus } from '~/components/page/list-status';
import { Pager } from '~/components/page/pager';
import { Panel, PanelTone } from '~/components/page/panels';
import { AccountEmpty } from '~/features/account/frame/account-empty';
import { AccountFrame } from '~/features/account/frame/account-frame';
import { AccountListFault } from '~/features/account/frame/faults';
import { AccountSection } from '~/features/account/frame/sections';
import { SignOutOnPhone } from '~/features/account/frame/sign-out-on-phone';

import {
    clearLabel,
    emptyAdvice,
    type SavedList,
    savedListAddress,
    SavedParameter,
    type SavedQuestion,
} from './saved-list';
import { SavedPlace, SavedTiles } from './saved-place';

interface SavedPageProps {
    readonly depositMode: DepositMode;
    readonly dishIds: readonly Id[];
    readonly list: SavedList | null;
    readonly question: SavedQuestion;
    readonly showsPoints: boolean;
}

const EVERYTHING = savedListAddress({});

function SavedResults({
    depositMode,
    list,
}: {
    readonly depositMode: DepositMode;
    readonly list: SavedList;
}) {
    const t = useTranslations('account');
    const common = useTranslations('common');
    const { choices, dishes, pages, question, total } = list;

    return (
        <>
            <Enter effect={EntranceEffect.Rise}>
                <ListBar
                    choices={{
                        items: choices,
                        label: t('frame.kind'),
                        parameter: SavedParameter.Kind,
                    }}
                    search={{
                        parameter: SavedParameter.Search,
                        placeholder: t('saved.search'),
                        value: question.word,
                    }}
                    url={EVERYTHING}
                />
            </Enter>
            <Enter effect={EntranceEffect.Rise}>
                <ListStatus
                    clearLabel={clearLabel(common, question)}
                    count={common('count.dishes', { count: total })}
                    isClearShown={question.kind !== '' || question.word !== ''}
                    url={EVERYTHING}
                />
            </Enter>
            <ListResults>
                {dishes.length > 0 ? (
                    <SavedTiles depositMode={depositMode} dishes={dishes} />
                ) : (
                    <ListEmpty
                        clearLabel={clearLabel(common, question)}
                        heading={<h2 />}
                        text={emptyAdvice(t, question)}
                        title={t('saved.noneFound')}
                        url={EVERYTHING}
                    />
                )}
                <Pager
                    addresses={Array.from({ length: pages }, (_, place) =>
                        savedListAddress({ ...question, page: place + 1 }),
                    )}
                    current={question.page}
                    label={t('saved.pages')}
                />
            </ListResults>
        </>
    );
}

export function SavedPage({
    depositMode,
    dishIds,
    list,
    question,
    showsPoints,
}: SavedPageProps) {
    const t = useTranslations('account.saved');
    const empty = (
        <AccountEmpty
            drawing={DrawingName.AccountPizza}
            title={t('empty')}
        />
    );

    return (
        <AccountFrame section={AccountSection.Saved} showsPoints={showsPoints}>
            <Panel tone={PanelTone.Light}>
                <List hasFailed={list === null}>
                    {list === null ? (
                        <AccountListFault
                            address={savedListAddress(question)}
                        />
                    ) : (
                        <SavedPlace dishIds={dishIds} empty={empty}>
                            {list.isEmpty ? (
                                empty
                            ) : (
                                <SavedResults
                                    depositMode={depositMode}
                                    list={list}
                                />
                            )}
                        </SavedPlace>
                    )}
                </List>
                <SignOutOnPhone />
            </Panel>
        </AccountFrame>
    );
}
