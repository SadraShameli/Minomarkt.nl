import { timeOf } from '@minomarkt/shared/dates';
import { dayMonthText } from '@minomarkt/shared/format';
import { Check } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { DrawingName } from '~/components/drawings/names';
import { cn } from '~/lib/utils';

import type { StepPictures } from './order-pictures';
import type { ShownOrder } from './shown-order';

type ShownStep = ShownOrder['steps'][number];

const MOVEMENTS = {
    [DrawingName.AccountPhone]: MovementName.Phone,
    [DrawingName.Bag]: MovementName.Bag,
    [DrawingName.Grill]: MovementName.Grill,
    [DrawingName.Wrap]: MovementName.Wrap,
} as const;

function StepDrawing({
    isCurrent,
    movement,
    picture,
}: Pick<ShownStep, 'isCurrent'> & {
    readonly movement: MovementName;
    readonly picture: ReactNode;
}) {
    return (
        <span
            aria-hidden
            className={cn(
                'h-7 justify-self-center desktop:absolute desktop:start-6 desktop:-top-9 desktop:h-24 desktop:origin-bottom-left desktop:rtl:origin-bottom-right',
                !isCurrent && 'desktop:scale-78',
            )}
        >
            <MovingDrawing
                className="h-full"
                isRepeating={isCurrent}
                movement={movement}
            >
                {picture}
            </MovingDrawing>
        </span>
    );
}

function lookOf({ isCurrent, isDone }: ShownStep): string {
    if (isCurrent) {
        return 'bg-primary-950 text-white in-data-[tone=dark]:bg-white in-data-[tone=dark]:text-primary-950';
    }
    return isDone
        ? 'bg-primary-300 text-primary-950'
        : 'bg-primary-100 text-primary-950 in-data-[tone=dark]:bg-primary-900 in-data-[tone=dark]:text-white';
}

export function OrderSteps({
    className,
    pictures,
    steps,
}: {
    readonly className?: string;
    readonly pictures: StepPictures;
    readonly steps: readonly ShownStep[];
}) {
    const locale = useLocale();
    const t = useTranslations('order.steps');

    return steps.length === 0 ? null : (
        <ol
            aria-label={t('label')}
            className={cn(
                'grid grid-cols-2 gap-2 desktop:grid-cols-4 desktop:gap-5 desktop:pt-9 narrow:gap-3',
                className,
            )}
        >
            {steps.map((step, place) => {
                const isFinished =
                    step.isDone ||
                    (step.isCurrent && place === steps.length - 1);
                return (
                    <li
                        aria-current={step.isCurrent ? 'step' : undefined}
                        className={cn(
                            'relative grid min-h-size-52-60 grid-cols-[26px_minmax(0,1fr)] items-center gap-1.5 rounded-[17px] px-space-8-9 py-1.5 desktop:min-h-40 desktop:grid-cols-1 desktop:items-end desktop:rounded-2xl desktop:px-6 desktop:pt-0 desktop:pb-6 narrow:px-4.5 narrow:pb-5',
                            lookOf(step),
                        )}
                        data-drawing-area
                        key={step.label}
                    >
                        <StepDrawing
                            isCurrent={step.isCurrent}
                            movement={MOVEMENTS[step.drawing]}
                            picture={pictures[step.drawing]}
                        />
                        <span>
                            <strong className="block text-[15px] leading-[1.05] font-extrabold tracking-[-0.02em] desktop:text-[26px] narrow:text-[21px]">
                                {step.label}
                            </strong>
                            {step.moment !== null && (
                                <time
                                    className="block text-[14px] leading-[1.3] desktop:mt-1.5 desktop:text-[17px]"
                                    dateTime={step.moment}
                                >
                                    {dayMonthText(step.moment, locale)} ·{' '}
                                    {timeOf(new Date(step.moment))}
                                </time>
                            )}
                        </span>
                        {isFinished && (
                            <span className="absolute -end-1 -top-1.5 grid size-5.5 place-items-center rounded-pill bg-primary-700 text-white desktop:end-5 desktop:top-4 desktop:size-9">
                                <Check className="size-3/5 stroke-3" />
                                <span className="sr-only">{t('done')}</span>
                            </span>
                        )}
                    </li>
                );
            })}
        </ol>
    );
}
