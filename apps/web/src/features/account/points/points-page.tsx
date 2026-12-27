import { amountText } from '@minomarkt/shared/amounts';
import type {
    OwnPoints,
    PointsQuestion,
} from '@minomarkt/shared/shapes/account';
import type { PointsForSite } from '@minomarkt/shared/shapes/site-settings';

import { DrawingName } from '~/components/drawings/names';
import { CountUp } from '~/components/motion/count-up';
import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { SplitTitle } from '~/components/motion/split-title';
import { List, ListResults } from '~/components/page/list';
import { ListBar } from '~/components/page/list-bar';
import { ListEmpty } from '~/components/page/list-empty';
import { ListStatus } from '~/components/page/list-status';
import { OrderPageLink } from '~/components/page/order-page-link';
import { PageTitle } from '~/components/page/page-title';
import { Pager } from '~/components/page/pager';
import { Panel, PanelTone } from '~/components/page/panels';
import {
    AccountDrawing,
    DrawingShadow,
} from '~/features/account/frame/account-drawing';
import { AccountEmpty } from '~/features/account/frame/account-empty';
import {
    ACCOUNT_HEADING,
    ACCOUNT_TEXT,
    AccountFrame,
} from '~/features/account/frame/account-frame';
import { AccountListFault } from '~/features/account/frame/list-fault';
import { AccountSection } from '~/features/account/frame/sections';
import { SignOutOnPhone } from '~/features/account/frame/sign-out';
import { PointsPizza } from '~/features/account/overview/points-pizza';
import { cn } from '~/lib/utils';

import { pointsGoal, worthCents } from './goal';
import {
    lastPage,
    pointsChoices,
    pointsListAddress,
    PointsParameter,
} from './points-list';
import { PointsTable } from './points-table';
import { conditionsText, earningText, goalText, pointsSteps } from './rules';

const [
    TITLE_BEAT,
    VALUE_BEAT,
    GOAL_BEAT,
    EARNING_BEAT,
    ORDER_BEAT,
    PIZZA_BEAT,
] = beatsOf([
    EntranceEffect.Title,
    EntranceEffect.Rise,
    EntranceEffect.Rise,
    EntranceEffect.Rise,
    EntranceEffect.Rise,
    EntranceEffect.Rise,
]);

const NEGATIVE = 'Dit verrekenen we met je volgende punten.';

interface PointsOpeningProps {
    readonly balance: number;
    readonly settings: PointsForSite;
}

function PointsOpening({ balance, settings }: PointsOpeningProps) {
    const unit = balance === 1 ? 'punt' : 'punten';
    const worth = worthCents(balance, settings);
    const goal = goalText(balance, settings);
    const { reached, slices, target } = pointsGoal(balance, settings);

    return (
        <div className="grid grid-cols-[minmax(0,1fr)_min(154px,46vw)] items-center gap-x-2 gap-y-[calc(9px+var(--account-room)*0.04)] desktop:grid-cols-[minmax(0,1fr)_auto] desktop:gap-x-[72px] desktop:gap-y-0">
            <div className="@container [--title-inset:0px] desktop:self-end">
                <PageTitle
                    beat={TITLE_BEAT}
                    className="min-[1320px]:whitespace-nowrap"
                    title={`${balance} ${unit}`}
                >
                    <span className="block">
                        <CountUp>{String(balance)}</CountUp>
                    </span>{' '}
                    {unit}
                </PageTitle>
                {(worth > 0 || balance < 0) && (
                    <Enter
                        beat={VALUE_BEAT}
                        className="mt-[11px] text-[16px] desktop:mt-[calc(6px+var(--account-room)*0.054)] desktop:text-[22px]"
                        effect={EntranceEffect.Rise}
                        render={<p />}
                    >
                        {balance < 0 ? NEGATIVE : `Waarde ${amountText(worth)}`}
                    </Enter>
                )}
            </div>
            <div className="col-span-full desktop:col-span-1 desktop:mt-[calc(14px+var(--account-room)*0.074)] desktop:self-start">
                {goal !== null && (
                    <Enter
                        beat={GOAL_BEAT}
                        className="mb-1.5 text-[24px] leading-[1.1] font-extrabold tracking-[-0.02em] text-balance desktop:mb-2.5 desktop:text-[min(clamp(26px,2.6vw,38px),26px+var(--account-room)*0.04)] smallest:text-[18px]"
                        effect={EntranceEffect.Rise}
                        render={<p />}
                    >
                        {goal}
                    </Enter>
                )}
                <Enter
                    beat={EARNING_BEAT}
                    className="desktop:text-[20px]"
                    effect={EntranceEffect.Rise}
                    render={<p />}
                >
                    {earningText(settings)}
                </Enter>
                <Enter
                    beat={ORDER_BEAT}
                    effect={EntranceEffect.Rise}
                    render={
                        <OrderPageLink className="mt-4 w-full desktop:mt-[calc(14px+var(--account-room)*0.06)] desktop:w-auto [@media(max-width:800px)_and_(max-height:700px)]:mt-[11px] [@media(max-width:800px)_and_(max-height:700px)]:h-11" />
                    }
                >
                    Eten bestellen
                </Enter>
            </div>
            <Enter
                beat={PIZZA_BEAT}
                className="w-[min(100%,130px+var(--account-room)*0.45)] [grid-area:1/2] desktop:-my-8 desktop:w-[min(42vw,560px,340px+var(--account-room)*0.74)] desktop:[grid-area:1/2/3/3]"
                effect={EntranceEffect.Rise}
                {...(target > 0
                    ? {
                          'aria-label': 'Voortgang naar je Mino Punten-korting',
                          'aria-valuemax': target,
                          'aria-valuemin': 0,
                          'aria-valuenow': reached,
                          'aria-valuetext': `${balance} van ${target} punten`,
                          role: 'progressbar',
                      }
                    : {})}
            >
                <PointsPizza slices={slices} />
            </Enter>
        </div>
    );
}

interface PointsHistoryProps extends PointsOpeningProps {
    readonly own: OwnPoints;
    readonly question: PointsQuestion;
}

function PointsHistory({
    balance,
    own: { entries, total },
    question: { kind, page },
    settings,
}: PointsHistoryProps) {
    const everything = pointsListAddress({ kind: null, page: 1 });

    return (
        <>
            <Enter effect={EntranceEffect.Rise}>
                <ListBar
                    choices={{
                        items: pointsChoices(kind),
                        label: 'Soort',
                        parameter: PointsParameter.Kind,
                    }}
                    url={everything}
                />
            </Enter>
            <Enter effect={EntranceEffect.Rise}>
                <ListStatus
                    count={total === 1 ? '1 regel' : `${total} regels`}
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
                        text="Kies een ander filter."
                        title="Geen regels gevonden"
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
                    label="Paginering van het puntenoverzicht"
                />
            </ListResults>
        </>
    );
}

function PointsSteps({ settings }: { readonly settings: PointsForSite }) {
    return (
        <ul className="mt-5 grid gap-[11px] desktop:mt-26 desktop:grid-cols-3 desktop:gap-5">
            {pointsSteps(settings).map(({ drawing, text, title }) => (
                <Enter
                    className="grid grid-cols-[var(--spacing-size-62-72)_minmax(0,1fr)] items-center gap-x-space-16-18 rounded-[24px] bg-white p-4 text-[16px] leading-[1.35] desktop:block desktop:rounded-[32px] desktop:px-7 desktop:pt-0 desktop:pb-7 desktop:text-[20px] desktop:leading-[1.45] narrow:px-5 narrow:pb-6 narrow:text-[18px]"
                    data-drawing-area=""
                    effect={EntranceEffect.Card}
                    key={title}
                    render={<li />}
                >
                    <AccountDrawing
                        className="row-span-2 h-14 justify-self-center desktop:-mt-12 desktop:mb-6 desktop:h-32 desktop:justify-self-auto [&_svg]:h-full [&_svg]:w-auto max-desktop:[&_svg]:max-w-[62px]"
                        name={drawing}
                        shadow={DrawingShadow.Small}
                    />
                    <h3 className="mb-1 text-[23px] leading-none font-extrabold tracking-[-0.02em] desktop:mb-2.5 desktop:text-[34px] narrow:text-[26px]">
                        {title}
                    </h3>
                    <p className="text-balance">{text}</p>
                </Enter>
            ))}
        </ul>
    );
}

export function PointsOff() {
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
                    title="Mino Punten sparen is op dit moment niet actief."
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
                    Puntenoverzicht
                </SplitTitle>
                {hasNone ? (
                    <Enter
                        className={ACCOUNT_TEXT}
                        effect={EntranceEffect.Rise}
                        render={<p />}
                    >
                        Je hebt nog geen punten gespaard.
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
                    Zo werkt sparen
                </SplitTitle>
                <PointsSteps settings={settings} />
                <Enter
                    className="mt-4 text-[16px] desktop:mt-7 desktop:text-[18px]"
                    effect={EntranceEffect.Rise}
                    render={<p />}
                >
                    {conditionsText(settings, own?.nextExpiry ?? null)}
                </Enter>
                <SignOutOnPhone />
            </Panel>
        </AccountFrame>
    );
}
