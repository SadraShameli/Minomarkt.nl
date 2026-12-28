import type { Id } from '@minomarkt/shared/shapes/basics';
import type { PointsForSite } from '@minomarkt/shared/shapes/site-settings';
import { useLocale, useTranslations } from 'next-intl';

import {
    DrawingShadow,
    NamedDrawing,
} from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { PointsPizza } from '~/components/drawings/points-pizza';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { SplitTitle } from '~/components/motion/split-title';
import { Panel, PanelTone } from '~/components/page/panels';
import { AccountEmpty } from '~/features/account/frame/account-empty';
import { AccountFrame } from '~/features/account/frame/account-frame';
import {
    ACCOUNT_HEADING,
    ACCOUNT_TEXT,
} from '~/features/account/frame/account-looks';
import { AccountListFault } from '~/features/account/frame/faults';
import { AccountSection } from '~/features/account/frame/sections';
import { SignOutOnPhone } from '~/features/account/frame/sign-out-on-phone';
import { cn } from '~/lib/utils';

import {
    type KnownPoints,
    LiveConditions,
    LiveOpening,
    OwnHistory,
} from './own-points';
import { POINTS } from './points-address';
import { PointsOpening } from './points-opening';
import { PointsTable } from './points-table';
import { earningText, pointsSteps } from './rules';
import type { ShownPoints } from './shown-points';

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
                <AccountEmpty title={t('off')} />
                <SignOutOnPhone />
            </Panel>
        </AccountFrame>
    );
}

interface PointsPageProps {
    readonly known: KnownPoints;
    readonly owner: Id;
    readonly settings: PointsForSite;
    readonly shown: ShownPoints | null;
}

export function PointsPage({
    known,
    owner,
    settings,
    shown,
}: PointsPageProps) {
    const locale = useLocale();
    const t = useTranslations('account');
    const { conditions, opening } = shown ?? known;
    const table = {
        balance: t('points.table.balance'),
        date: t('points.table.date'),
        order: t('points.table.order'),
        points: t('points.table.points'),
        value: t('points.table.value'),
        what: t('points.table.what'),
    };
    const around = {
        earning: earningText(t, settings, locale),
        order: t('frame.order'),
        pizza: <PointsPizza slices={opening.slices} />,
    };

    return (
        <AccountFrame
            opening={
                <LiveOpening {...around} owner={owner}>
                    <PointsOpening {...around} opening={opening} />
                </LiveOpening>
            }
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
                <OwnHistory
                    fault={<AccountListFault address={POINTS} />}
                    none={
                        <Enter
                            className={ACCOUNT_TEXT}
                            effect={EntranceEffect.Rise}
                            render={<p />}
                        >
                            {t('points.none')}
                        </Enter>
                    }
                    owner={owner}
                    texts={{
                        kind: t('frame.kind'),
                        noneFound: t('points.noneFound'),
                        pages: t('points.pages'),
                        table,
                    }}
                >
                    {shown && (
                        <PointsTable
                            balance={shown.balance}
                            entries={shown.entries}
                            texts={table}
                            worth={shown.worth}
                        />
                    )}
                </OwnHistory>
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
                    <LiveConditions owner={owner}>{conditions}</LiveConditions>
                </Enter>
                <SignOutOnPhone />
            </Panel>
        </AccountFrame>
    );
}
