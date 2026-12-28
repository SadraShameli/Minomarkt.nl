import type { ReactNode } from 'react';

import { CountUp } from '~/components/motion/count-up';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { OrderPageLink } from '~/components/page/order-page-link';
import { PageTitle } from '~/components/page/page-title';

import type { ShownPoints } from './shown-points';

interface PointsOpeningProps {
    readonly earning: string;
    readonly opening: ShownPoints['opening'];
    readonly order: string;
    readonly pizza: ReactNode;
}

export function PointsOpening({
    earning,
    opening: { balance, goal, progress, unit, worth },
    order,
    pizza,
}: PointsOpeningProps) {
    return (
        <div className="grid grid-cols-[minmax(0,1fr)_min(154px,46vw)] items-center gap-x-2 gap-y-[calc(9px+var(--account-room)*0.04)] desktop:grid-cols-[minmax(0,1fr)_auto] desktop:gap-x-[72px] desktop:gap-y-0">
            <div className="@container [--title-inset:0px] desktop:self-end">
                <PageTitle
                    className="min-[1320px]:whitespace-nowrap"
                    title={`${balance} ${unit}`}
                >
                    <CountUp>{String(balance)}</CountUp>{' '}
                    {unit}
                </PageTitle>
                {worth !== null && (
                    <Enter
                        className="mt-[11px] text-[16px] desktop:mt-[calc(6px+var(--account-room)*0.054)] desktop:text-[22px]"
                        effect={EntranceEffect.Rise}
                        render={<p />}
                    >
                        {worth}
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
                        {goal}
                    </Enter>
                )}
                <Enter
                    className="desktop:text-[20px]"
                    effect={EntranceEffect.Rise}
                    render={<p />}
                >
                    {earning}
                </Enter>
                <Enter
                    effect={EntranceEffect.Rise}
                    render={
                        <OrderPageLink className="mt-4 w-full desktop:mt-[calc(14px+var(--account-room)*0.06)] desktop:w-auto [@media(max-width:800px)_and_(max-height:700px)]:mt-[11px] [@media(max-width:800px)_and_(max-height:700px)]:h-11" />
                    }
                >
                    {order}
                </Enter>
            </div>
            <Enter
                className="w-[min(100%,130px+var(--account-room)*0.45)] [grid-area:1/2] desktop:-my-8 desktop:w-[min(42vw,560px,340px+var(--account-room)*0.74)] desktop:[grid-area:1/2/3/3]"
                effect={EntranceEffect.Rise}
                {...(progress && {
                    'aria-label': progress.label,
                    'aria-valuemax': progress.target,
                    'aria-valuemin': 0,
                    'aria-valuenow': progress.reached,
                    'aria-valuetext': progress.text,
                    role: 'progressbar',
                })}
            >
                {pizza}
            </Enter>
        </div>
    );
}
