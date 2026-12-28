import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { getLocale, getTranslations } from 'next-intl/server';

import {
    DrawingShadow,
    NamedDrawing,
} from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { PointsPizza } from '~/components/drawings/points-pizza';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { PageTitle } from '~/components/page/page-title';
import { PartMessages } from '~/components/part-messages';
import { AccountFrame } from '~/features/account/frame/account-frame';
import { ACCOUNT_TEXT } from '~/features/account/frame/account-looks';
import { AccountOutOfReach } from '~/features/account/frame/faults';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { SignOutOnPhone } from '~/features/account/frame/sign-out-on-phone';
import type { KnownCustomer } from '~/features/account/frame/signed-in';
import { HandOver } from '~/lib/query/hand-over';
import { queryKeys } from '~/lib/query/query-keys';
import { cn } from '~/lib/utils';

import { ClaimOrders } from './claim-orders';
import { OwnFirstOrder, OwnOverview } from './own-overview';
import type { ShownOverview } from './shown-overview';

const GREETING = 'account-greeting';

const SMALL_DRAWING =
    'h-11 flex-[0_0_58px] desktop:absolute desktop:top-7 desktop:end-7 desktop:h-22 narrow:top-5 narrow:end-5 narrow:h-16 [&_svg]:mx-auto [&_svg]:h-full [&_svg]:w-auto max-desktop:[&_svg]:max-w-full';

const SAVED_DRAWING =
    'absolute top-1.5 -end-4 w-[122px] -rotate-13 desktop:top-1 desktop:-end-[30px] desktop:w-[264px] narrow:w-[210px] [&_svg]:h-auto [&_svg]:w-full';

const BURGER =
    'absolute inset-x-0 top-0 h-[104px] desktop:relative desktop:inset-auto desktop:h-auto desktop:min-h-[calc(190px+var(--account-room)*0.37)] desktop:w-[clamp(300px,33vw,480px)] desktop:self-stretch [&_svg]:absolute [&_svg]:-top-[22px] [&_svg]:-end-2.5 [&_svg]:h-auto [&_svg]:w-[min(50%,240px)] desktop:[&_svg]:-top-32 desktop:[&_svg]:-end-6 desktop:[&_svg]:w-[78%] [@media(max-width:800px)_and_(max-height:700px)]:[&_svg]:w-2/5';

interface OverviewProps extends Pick<KnownCustomer, 'account'> {
    readonly isInsteadOfMissingPage?: boolean;
    readonly reading: Promise<Refusal | ShownOverview>;
    readonly text?: string;
}

function SmallDrawing({ name }: { readonly name: DrawingName }) {
    return (
        <NamedDrawing
            className={SMALL_DRAWING}
            name={name}
            shadow={DrawingShadow.Small}
        />
    );
}

export async function Overview({
    account: { customerId, displayName, emailConfirmed, points },
    isInsteadOfMissingPage = false,
    reading,
    text,
}: OverviewProps) {
    const [answer, locale, t] = await Promise.all([
        reading,
        getLocale(),
        getTranslations('account'),
    ]);
    if (isProblem(answer)) {
        return (
            <AccountOutOfReach
                address={accountAddress(AccountSection.Overview)}
            />
        );
    }

    return (
        <HandOver
            answers={[
                {
                    answer,
                    queryKey: queryKeys.accountOverview(customerId, locale),
                },
            ]}
        >
            <AccountFrame
                opening={
                    <>
                        <PageTitle
                            className="wrap-anywhere outline-none"
                            id={GREETING}
                            tabIndex={-1}
                            title={t('overview.greeting', {
                                name: displayName,
                            })}
                        />
                        {isInsteadOfMissingPage && (
                            <Enter
                                className={ACCOUNT_TEXT}
                                effect={EntranceEffect.Rise}
                                render={<p />}
                                role="status"
                            >
                                {t('overview.missingPage')}
                            </Enter>
                        )}
                        {text && !isInsteadOfMissingPage && (
                            <Enter
                                className={cn(
                                    ACCOUNT_TEXT,
                                    'whitespace-pre-line',
                                )}
                                effect={EntranceEffect.Rise}
                                render={<p />}
                            >
                                {text}
                            </Enter>
                        )}
                        <OwnFirstOrder
                            beat={0}
                            owner={customerId}
                            picture={
                                <NamedDrawing
                                    className={BURGER}
                                    name={DrawingName.AccountBurger}
                                    shadow={DrawingShadow.Large}
                                />
                            }
                            texts={{
                                order: t('frame.order'),
                                title: t('orders.empty'),
                            }}
                        />
                    </>
                }
                section={AccountSection.Overview}
                showsPoints={points !== null}
            >
                <OwnOverview
                    claim={
                        answer.hasClaim && (
                            <PartMessages parts={['account']}>
                                <ClaimOrders
                                    customerId={customerId}
                                    focusAfter={GREETING}
                                    isConfirmed={emailConfirmed}
                                />
                            </PartMessages>
                        )
                    }
                    drawings={{
                        addresses: <SmallDrawing name={DrawingName.House} />,
                        details: <SmallDrawing name={DrawingName.Card} />,
                        pizza: answer.tiles.points && (
                            <PointsPizza slices={answer.tiles.points.slices} />
                        ),
                        preferences: <SmallDrawing name={DrawingName.Plate} />,
                        saved: (
                            <NamedDrawing
                                className={SAVED_DRAWING}
                                name={DrawingName.HeartPizza}
                            />
                        ),
                    }}
                    owner={customerId}
                    recent={{
                        all: t('orders.all'),
                        title: t('overview.recent'),
                    }}
                    tiles={{
                        addresses: t('frame.tabs.addresses'),
                        details: t('frame.tabs.details'),
                        detailsText: t('overview.tiles.details'),
                        preferences: t('frame.tabs.preferences'),
                        preferencesText: t('overview.tiles.preferences'),
                        saved: t('frame.titles.saved'),
                    }}
                    title={t('overview.title')}
                >
                    <SignOutOnPhone />
                </OwnOverview>
            </AccountFrame>
        </HandOver>
    );
}
