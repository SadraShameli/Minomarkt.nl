import type {
    OwnPoints,
    PointsQuestion,
} from '@minomarkt/shared/shapes/account';
import type { PointsForSite } from '@minomarkt/shared/shapes/site-settings';
import { useLocale, useTranslations } from 'next-intl';

import {
    DrawingShadow,
    NamedDrawing,
} from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { SplitTitle } from '~/components/motion/split-title';
import { List, ListResults } from '~/components/page/list';
import { ListBar } from '~/components/page/list-bar';
import { ListEmpty } from '~/components/page/list-empty';
import { ListStatus } from '~/components/page/list-status';
import { Pager } from '~/components/page/pager';
import { Panel, PanelTone } from '~/components/page/panels';
import { AccountEmpty } from '~/features/account/frame/account-empty';
import {
    ACCOUNT_HEADING,
    ACCOUNT_TEXT,
    AccountFrame,
} from '~/features/account/frame/account-frame';
import { AccountListFault } from '~/features/account/frame/faults';
import { AccountSection } from '~/features/account/frame/sections';
import { SignOutOnPhone } from '~/features/account/frame/sign-out-on-phone';
import { cn } from '~/lib/utils';

import { worthCents } from './goal';
import {
    lastPage,
    pointsChoices,
    pointsListAddress,
    PointsParameter,
} from './points-list';
import { PointsOpening } from './points-opening';
import { PointsTable } from './points-table';
import { conditionsText, pointsSteps } from './rules';

interface PointsHistoryProps {
    readonly balance: number;
    readonly own: OwnPoints;
    readonly question: PointsQuestion;
    readonly settings: PointsForSite;
}

function PointsHistory({
    balance,
    own: { entries, total },
    question: { kind, page },
    settings,
}: PointsHistoryProps) {
    const t = useTranslations('account');
    const common = useTranslations('common');
    const everything = pointsListAddress({ kind: null, page: 1 });

    return (
        <>
            <Enter effect={EntranceEffect.Rise}>
                <ListBar
                    choices={{
                        items: pointsChoices(t, kind),
                        label: t('frame.kind'),
                        parameter: PointsParameter.Kind,
                    }}
                    url={everything}
                />
            </Enter>
            <Enter effect={EntranceEffect.Rise}>
                <ListStatus
                    clearLabel={common('clearFilters')}
                    count={t('points.count', { count: total })}
                    isClearShown={kind !== null}
                    url={everything}
                />
            </Enter>
            <ListResults>
                {entries.length > 0 ? (
                    <PointsTable
                        balance={balance}
                        entries={entries}
                        hasValue={settings.pointValueHundredths > 0}
                        worthCents={worthCents(balance, settings)}
                    />
                ) : (
                    <ListEmpty
                        clearLabel={common('clearFilters')}
                        text={t('frame.otherFilter')}
                        title={t('points.noneFound')}
                        url={everything}
                    />
                )}
                <Pager
                    addresses={Array.from(
                        { length: lastPage(total) },
                        (_, place) =>
                            pointsListAddress({ kind, page: place + 1 }),
                    )}
                    current={page}
                    label={t('points.pages')}
                />
            </ListResults>
        </>
    );
}

function PointsSteps({ settings }: { readonly settings: PointsForSite }) {
    const locale = useLocale();
    const t = useTranslations('account');

    return (
        <ul className="mt-5 grid gap-[11px] desktop:mt-26 desktop:grid-cols-3 desktop:gap-5">
            {pointsSteps(t, settings, locale).map(
                ({ drawing, text, title }) => (
                    <Enter
                        className="grid grid-cols-[var(--spacing-size-62-72)_minmax(0,1fr)] items-center gap-x-space-16-18 rounded-[24px] bg-white p-4 text-[16px] leading-[1.35] desktop:block desktop:rounded-[32px] desktop:px-7 desktop:pt-0 desktop:pb-7 desktop:text-[20px] desktop:leading-[1.45] narrow:px-5 narrow:pb-6 narrow:text-[18px]"
                        data-drawing-area=""
                        effect={EntranceEffect.Card}
                        key={title}
                        render={<li />}
                    >
                        <NamedDrawing
                            className="row-span-2 h-14 justify-self-center desktop:-mt-12 desktop:mb-6 desktop:h-32 desktop:justify-self-auto [&_svg]:h-full [&_svg]:w-auto max-desktop:[&_svg]:max-w-[62px]"
                            name={drawing}
                            shadow={DrawingShadow.Small}
                        />
                        <h3 className="mb-1 text-[23px] leading-none font-extrabold tracking-[-0.02em] desktop:mb-2.5 desktop:text-[34px] narrow:text-[26px]">
                            {title}
                        </h3>
                        <p className="text-balance">{text}</p>
                    </Enter>
                ),
            )}
        </ul>
    );
}

export function PointsOff() {
    const t = useTranslations('account.points');

    return (
        <AccountFrame
            drawing={DrawingName.Coin}
            section={AccountSection.Points}
            showsPoints={false}
            tone={PanelTone.Sand}
        >
            <Panel tone={PanelTone.Light}>
                <AccountEmpty
                    drawing={DrawingName.AccountBurger}
                    title={t('off')}
                />
                <SignOutOnPhone />
            </Panel>
        </AccountFrame>
    );
}

interface PointsPageProps {
    readonly balance: number;
    readonly own: OwnPoints | null;
    readonly question: PointsQuestion;
    readonly settings: PointsForSite;
}

export function PointsPage({
    balance: knownBalance,
    own,
    question,
    settings,
}: PointsPageProps) {
    const locale = useLocale();
    const t = useTranslations('account');
    const balance = own?.balance ?? knownBalance;
    const hasNone = own?.total === 0 && question.kind === null;

    return (
        <AccountFrame
            opening={<PointsOpening balance={balance} settings={settings} />}
            section={AccountSection.Points}
            showsPoints
        >
            <Panel>
                <SplitTitle
                    className={cn(ACCOUNT_HEADING, 'scroll-mt-32')}
                    id="puntenoverzicht"
                >
                    {t('points.history')}
                </SplitTitle>
                {hasNone ? (
                    <Enter
                        className={ACCOUNT_TEXT}
                        effect={EntranceEffect.Rise}
                        render={<p />}
                    >
                        {t('points.none')}
                    </Enter>
                ) : (
                    <List
                        className="mt-4 desktop:mt-10"
                        hasFailed={own === null}
                    >
                        {own === null ? (
                            <AccountListFault
                                address={pointsListAddress(question)}
                            />
                        ) : (
                            <PointsHistory
                                balance={balance}
                                own={own}
                                question={question}
                                settings={settings}
                            />
                        )}
                    </List>
                )}
            </Panel>
            <Panel tone={PanelTone.Light}>
                <SplitTitle className={ACCOUNT_HEADING}>
                    {t('points.howItWorks')}
                </SplitTitle>
                <PointsSteps settings={settings} />
                <Enter
                    className="mt-4 text-[16px] desktop:mt-7 desktop:text-[18px]"
                    effect={EntranceEffect.Rise}
                    render={<p />}
                >
                    {conditionsText(
                        t,
                        settings,
                        own?.nextExpiry ?? null,
                        locale,
                    )}
                </Enter>
                <SignOutOnPhone />
            </Panel>
        </AccountFrame>
    );
}
