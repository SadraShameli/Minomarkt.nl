import { amountText } from '@minomarkt/shared/amounts';
import type { PointsForSite } from '@minomarkt/shared/shapes/site-settings';

import { useLocale, useTranslations } from 'next-intl';

import { PointsPizza } from '~/components/drawings/points-pizza';
import { CountUp } from '~/components/motion/count-up';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { OrderPageLink } from '~/components/page/order-page-link';
import { PageTitle } from '~/components/page/page-title';
import { Unknown } from '~/features/account/frame/unknown';

import { pointsGoal, worthCents } from './goal';
import { earningText, goalText } from './rules';

interface PointsOpeningProps {
    readonly balance: number | null;
    readonly settings: PointsForSite;
}

export function PointsOpening({ balance, settings }: PointsOpeningProps) {
    const locale = useLocale();
    const t = useTranslations('account');
    const known = balance ?? 0;
    const unit = t('points.unit', { count: known });
    const worth = worthCents(known, settings);
    const goal = goalText(t, known, settings, locale);
    const { reached, slices, target } = pointsGoal(known, settings);

    return (
        <div className="grid grid-cols-[minmax(0,1fr)_min(154px,46vw)] items-center gap-x-2 gap-y-[calc(9px+var(--account-room)*0.04)] desktop:grid-cols-[minmax(0,1fr)_auto] desktop:gap-x-[72px] desktop:gap-y-0">
            <div className="@container [--title-inset:0px] desktop:self-end">
                <PageTitle
                    className="min-[1320px]:whitespace-nowrap"
                    title={`${known} ${unit}`}
                >
                    <span className="block">
                        {balance === null ? (
                            <Unknown className="w-[1.4em]" />
                        ) : (
                            <CountUp>{String(balance)}</CountUp>
                        )}
                    </span>{' '}
                    {unit}
                </PageTitle>
                {(worth > 0 || known < 0) && (
                    <Enter
                        className="mt-[11px] text-[16px] desktop:mt-[calc(6px+var(--account-room)*0.054)] desktop:text-[22px]"
                        effect={EntranceEffect.Rise}
                        render={<p />}
                    >
                        {known < 0
                            ? t('points.negative')
                            : t('points.worth', {
                                  worth: amountText(worth, { locale }),
                              })}
                    </Enter>
                )}
            </div>
            <div className="col-span-full desktop:col-span-1 desktop:mt-[calc(14px+var(--account-room)*0.074)] desktop:self-start">
                {goal !== null && (
                    <Enter
                        className="mb-1.5 text-[24px] leading-[1.1] font-extrabold tracking-[-0.02em] text-balance desktop:mb-2.5 desktop:text-[min(clamp(26px,2.6vw,38px),26px+var(--account-room)*0.04)] smallest:text-[18px]"
                        effect={EntranceEffect.Rise}
                        render={<p />}
                    >
                        {balance === null
                            ? t.rich('points.toGoWaiting', {
                                  points: () => (
                                      <Unknown className="w-[1.4em]" />
                                  ),
                                  reward: () => (
                                      <Unknown className="w-[2.4em]" />
                                  ),
                              })
                            : goal}
                    </Enter>
                )}
                <Enter
                    className="desktop:text-[20px]"
                    effect={EntranceEffect.Rise}
                    render={<p />}
                >
                    {earningText(t, settings, locale)}
                </Enter>
                <Enter
                    effect={EntranceEffect.Rise}
                    render={
                        <OrderPageLink className="mt-4 w-full desktop:mt-[calc(14px+var(--account-room)*0.06)] desktop:w-auto [@media(max-width:800px)_and_(max-height:700px)]:mt-[11px] [@media(max-width:800px)_and_(max-height:700px)]:h-11" />
                    }
                >
                    {t('frame.order')}
                </Enter>
            </div>
            <Enter
                className="w-[min(100%,130px+var(--account-room)*0.45)] [grid-area:1/2] desktop:-my-8 desktop:w-[min(42vw,560px,340px+var(--account-room)*0.74)] desktop:[grid-area:1/2/3/3]"
                effect={EntranceEffect.Rise}
                {...(balance !== null && target > 0
                    ? {
                          'aria-label': t('points.progress'),
                          'aria-valuemax': target,
                          'aria-valuemin': 0,
                          'aria-valuenow': reached,
                          'aria-valuetext': t('points.progressValue', {
                              balance,
                              target,
                          }),
                          role: 'progressbar',
                      }
                    : {})}
            >
                <PointsPizza slices={slices} />
            </Enter>
        </div>
    );
}
