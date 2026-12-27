import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

import { PageTitle } from '~/components/page/page-title';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { Skeleton } from '~/components/ui/skeleton';
import type { AccountTexts } from '~/features/account/account-texts';
import {
    ACCOUNT_OPENING,
    ACCOUNT_ROOM,
    AccountFrame,
} from '~/features/account/frame/account-frame';
import { AccountQuestion } from '~/features/account/frame/account-question';
import { NeedsScripts } from '~/features/account/frame/needs-scripts';
import { SECTION_LOOKS } from '~/features/account/frame/section-looks';
import { AccountSection } from '~/features/account/frame/sections';
import { Unknown } from '~/features/account/frame/unknown';
import { BackLink } from '~/features/account/orders/order-page';
import { PointsOpening } from '~/features/account/points/points-opening';
import { SaidWaiting } from '~/lib/moving';
import { readSession } from '~/server/session';
import { readSettings } from '~/server/shop';

const CARDS = [0, 1, 2] as const;

function openingOf(
    t: AccountTexts,
    section: AccountSection,
    settings: SiteSettings | null,
): ReactNode {
    switch (section) {
        case AccountSection.Overview: {
            return (
                <PageTitle title={t('overview.greeting', { name: '' }).trim()}>
                    {t.rich('overview.greetingWaiting', {
                        name: () => <Unknown className="w-[3em]" />,
                    })}
                </PageTitle>
            );
        }
        case AccountSection.Order: {
            return (
                <>
                    <BackLink />
                    <PageTitle title={t(SECTION_LOOKS[section].title)}>
                        <Unknown className="w-[5em]" />
                    </PageTitle>
                </>
            );
        }
        case AccountSection.Points: {
            return settings?.points.enabled ? (
                <PointsOpening balance={null} settings={settings.points} />
            ) : undefined;
        }
        case AccountSection.Addresses:
        case AccountSection.Details:
        case AccountSection.Orders:
        case AccountSection.Preferences:
        case AccountSection.Saved: {
            return undefined;
        }
    }
}

export async function AccountWaiting({
    section,
}: {
    readonly section: AccountSection;
}) {
    const [session, answer, common, t] = await Promise.all([
        readSession(),
        readSettings(),
        getTranslations('common'),
        getTranslations('account'),
    ]);
    const settings = isProblem(answer) ? null : answer;

    return (
        <>
            <SaidWaiting />
            <p className="sr-only">{common('wait')}</p>
            <div aria-busy>
                {session === null ? (
                    <Panels className={ACCOUNT_ROOM}>
                        <Panel
                            className={ACCOUNT_OPENING}
                            tone={SECTION_LOOKS[section].tone}
                        >
                            <NeedsScripts />
                            <div className="h-svh" />
                        </Panel>
                    </Panels>
                ) : (
                    <AccountQuestion question={null}>
                        <AccountFrame
                            opening={openingOf(t, section, settings)}
                            section={section}
                            showsPoints={settings?.points.enabled ?? false}
                        >
                            <Panel
                                tone={
                                    section === AccountSection.Points
                                        ? PanelTone.White
                                        : PanelTone.Light
                                }
                            >
                                <div
                                    aria-hidden
                                    className="grid gap-space-11-12 noscript:hidden"
                                >
                                    {CARDS.map((card) => (
                                        <Skeleton
                                            className="h-size-104-120 rounded-[24px] desktop:h-size-146-170 desktop:rounded-[32px]"
                                            key={card}
                                        />
                                    ))}
                                </div>
                            </Panel>
                        </AccountFrame>
                    </AccountQuestion>
                )}
            </div>
        </>
    );
}
