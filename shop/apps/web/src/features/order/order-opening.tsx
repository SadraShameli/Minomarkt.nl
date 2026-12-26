import { timeOf } from '@minomarkt/shared/dates';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import type { ReactNode } from 'react';

import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { PageTitle } from '~/components/page/page-title';
import { Panel } from '~/components/page/panels';
import { dateText, pickupClockText, pickupDateText } from '~/lib/dutch';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { OrderDrawing } from './order-drawing';
import {
    OrderButtonLink,
    OrderLink,
    type OrderPageLink,
} from './order-links';
import {
    OrderExtra,
    type OrderStateView,
    OrderTone,
} from './order-state';

export const OPENING_TEXT =
    'mt-3 max-w-[33em] text-pretty short:mt-[9px] short:text-[16px] short:leading-[1.35] smallest:mt-1.5 smallest:leading-[1.3] desktop:mt-[clamp(14px,2.5svh,22px)] desktop:text-[20px]';

export const OPENING_ACTIONS =
    'mt-[clamp(14px,3svh,26px)] flex flex-wrap items-center gap-x-space-28 gap-y-2 smallest:mt-[9px]';

const PANEL =
    'short:pb-[23px] smallest:pb-4 desktop:grid desktop:grid-cols-[minmax(0,1fr)_clamp(200px,31vw,440px)] desktop:items-center desktop:gap-x-6 desktop:pb-(--opening-foot) desktop:[--opening-foot:clamp(36px,8svh,72px)]';

const FACTS =
    'mt-space-20 flex flex-wrap gap-x-5 gap-y-[11px] rounded-[24px] bg-white p-4 text-primary-950 short:mt-3.5 short:py-3 smallest:mt-[11px] smallest:gap-x-4 smallest:gap-y-1 smallest:px-3.5 smallest:py-[11px] desktop:mt-[clamp(16px,3.5svh,32px)] desktop:w-fit desktop:gap-x-12 desktop:gap-y-4 desktop:rounded-[32px] desktop:px-8 desktop:py-[clamp(16px,2.8svh,26px)]';

const MOMENT =
    'text-[clamp(21px,6.2vw,27px)] smallest:text-[20px] desktop:text-[min(clamp(28px,3.2vw,46px),5.5svh)]';

const DRAWING =
    'absolute right-gutter -bottom-[34px] z-1 desktop:static desktop:mb-[calc(-48px-var(--opening-foot))] desktop:grid desktop:place-items-center desktop:self-end';

const PICTURE =
    'h-[62px] w-auto desktop:h-auto desktop:w-[clamp(150px,min(19vw,32svh),280px)]';

const [TITLE_BEAT, TEXT_BEAT, ACTIONS_BEAT, FACTS_BEAT, DRAWING_BEAT] =
    beatsOf([
        EntranceEffect.Title,
        EntranceEffect.Rise,
        EntranceEffect.Rise,
        EntranceEffect.Card,
        EntranceEffect.Drawing,
    ]);

interface OrderOpeningProps {
    readonly links: readonly OrderPageLink[];
    readonly state: OrderStateView;
    readonly view: OrderView;
}

function Fact({
    children,
    isMoment = false,
    label,
}: {
    readonly children: ReactNode;
    readonly isMoment?: boolean;
    readonly label: string;
}) {
    return (
        <div className={cn(isMoment && 'basis-full')}>
            <dt className="text-16 smallest:text-[14px] smallest:leading-[1.3]">
                {label}
            </dt>
            <dd
                className={cn(
                    'mt-0.5 leading-[1.15] font-extrabold tracking-[-0.02em]',
                    isMoment ? MOMENT : 'text-[16px] desktop:text-[22px]',
                )}
            >
                {children}
            </dd>
        </div>
    );
}

function Facts({
    state,
    view,
}: Pick<OrderOpeningProps, 'state' | 'view'>) {
    const { number, pickup, placedAt } = view;
    const change = state.extras.find(
        ({ kind }) => kind === OrderExtra.TimeChanged,
    );
    return (
        <Enter
            beat={FACTS_BEAT}
            className={FACTS}
            effect={EntranceEffect.Card}
            render={<dl />}
        >
            {pickup !== null && (
                <Fact isMoment label={state.momentLabel}>
                    <span className="inline-block first-letter:uppercase">
                        {unbroken(pickupDateText(pickup))}
                    </span>{' '}
                    <span className="inline-block whitespace-nowrap tabular-nums">
                        {pickupClockText(pickup)}
                    </span>
                    {change && (
                        <span className="mt-1 block text-[16px] leading-[1.35] font-medium tracking-normal desktop:text-[19px]">
                            {change.text}
                        </span>
                    )}
                </Fact>
            )}
            <Fact label="Bestelling">#{number}</Fact>
            <Fact label="Geplaatst op">
                {unbroken(dateText(placedAt))} · {timeOf(new Date(placedAt))}
            </Fact>
        </Enter>
    );
}

export function OrderOpening({ links, state, view }: OrderOpeningProps) {
    const { drawing, text, title, tone } = state;
    const [first, ...others] = links;
    const usualVariant = tone === OrderTone.Dark ? 'outline' : 'dark';

    return (
        <Panel className={PANEL} tone={tone}>
            <div className="@container min-w-0 [--title-inset:0px]">
                <PageTitle beat={TITLE_BEAT} key={title} title={title} />
                <Enter
                    beat={TEXT_BEAT}
                    className={OPENING_TEXT}
                    effect={EntranceEffect.Rise}
                    render={<p />}
                >
                    {unbroken(text)}
                </Enter>
                {first && (
                    <Enter
                        beat={ACTIONS_BEAT}
                        className={OPENING_ACTIONS}
                        effect={EntranceEffect.Rise}
                    >
                        <OrderButtonLink
                            link={first}
                            variant={
                                first.isPayment ? 'default' : usualVariant
                            }
                        />
                        {others.map((link) => (
                            <OrderLink key={link.title} link={link} />
                        ))}
                    </Enter>
                )}
                <Facts state={state} view={view} />
            </div>
            <Enter
                aria-hidden
                beat={DRAWING_BEAT}
                className={DRAWING}
                data-drawing-area=""
                effect={EntranceEffect.Drawing}
                key={drawing}
            >
                <OrderDrawing className={PICTURE} name={drawing} />
            </Enter>
        </Panel>
    );
}
