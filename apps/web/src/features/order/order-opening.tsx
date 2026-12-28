import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { PageTitle } from '~/components/page/page-title';
import { Panel } from '~/components/page/panels';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { OPENING_ACTIONS, OPENING_TEXT } from './opening-looks';
import type { AskedOrder } from './order-address';
import { OrderButtonItems } from './order-buttons';
import { OrderExtra, OrderTone } from './order-kinds';
import type { Pictures } from './order-pictures';
import { OrderTiles, TileGround } from './order-tile';
import type { ShownOrder } from './shown-order';

const PANEL =
    'short:pb-[23px] smallest:pb-4 desktop:grid desktop:grid-cols-[minmax(0,1fr)_clamp(200px,31vw,440px)] desktop:items-center desktop:gap-x-6 desktop:pb-(--opening-foot) desktop:[--opening-foot:clamp(36px,8svh,72px)]';

const FACTS =
    'mt-space-16-20 flex flex-wrap gap-x-5 gap-y-[11px] rounded-[24px] bg-white p-4 text-primary-950 short:mt-3.5 short:py-3 smallest:mt-[11px] smallest:gap-x-4 smallest:gap-y-1 smallest:px-3.5 smallest:py-[11px] desktop:mt-[clamp(16px,3.5svh,32px)] desktop:w-fit desktop:gap-x-12 desktop:gap-y-4 desktop:rounded-[32px] desktop:px-8 desktop:py-[clamp(16px,2.8svh,26px)]';

const MOMENT =
    'text-[clamp(21px,6.2vw,27px)] smallest:text-[20px] desktop:text-[min(clamp(28px,3.2vw,46px),5.5svh)]';

const DRAWING =
    'absolute end-gutter -bottom-[34px] z-1 desktop:static desktop:mb-[calc(-48px-var(--opening-foot))] desktop:grid desktop:place-items-center desktop:self-end';

const [TITLE_BEAT, TEXT_BEAT, ACTIONS_BEAT, FACTS_BEAT, DRAWING_BEAT] = beatsOf(
    [
        EntranceEffect.Title,
        EntranceEffect.Rise,
        EntranceEffect.Rise,
        EntranceEffect.Card,
        EntranceEffect.Drawing,
    ],
);

interface OrderOpeningProps {
    readonly order: AskedOrder;
    readonly pictures: Pictures['openings'];
    readonly shown: ShownOrder;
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
            <dt className="text-15-16 smallest:text-[14px] smallest:leading-[1.3]">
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
    shown: { extras, number, pickup, placedAt },
}: Pick<OrderOpeningProps, 'shown'>) {
    const t = useTranslations('order.facts');
    const change = extras.find(({ kind }) => kind === OrderExtra.TimeChanged);
    return (
        <Enter
            beat={FACTS_BEAT}
            className={FACTS}
            effect={EntranceEffect.Card}
            render={<dl />}
        >
            {pickup !== null && (
                <Fact isMoment label={pickup.label}>
                    <span className="inline-block first-letter:uppercase">
                        {pickup.day}
                    </span>{' '}
                    <span className="inline-block whitespace-nowrap tabular-nums">
                        {pickup.clock}
                    </span>
                    {change && (
                        <span className="mt-1 block text-[16px] leading-[1.35] font-medium tracking-normal desktop:text-[19px]">
                            {change.text}
                        </span>
                    )}
                </Fact>
            )}
            <Fact label={t('number')}>
                <span dir="ltr">#{number}</span>
            </Fact>
            <Fact label={t('placedAt')}>
                {unbroken(placedAt.date)} · {placedAt.time}
            </Fact>
        </Enter>
    );
}

export function OrderOpening({ order, pictures, shown }: OrderOpeningProps) {
    const { drawing, text, title, tone } = shown;
    const buttons = shown.buttons.filter(({ isBelow }) => !isBelow);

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
                {buttons.length > 0 && (
                    <Enter
                        beat={ACTIONS_BEAT}
                        className={OPENING_ACTIONS}
                        effect={EntranceEffect.Rise}
                    >
                        <OrderTiles>
                            <OrderButtonItems
                                buttons={buttons}
                                ground={TileGround.Panel}
                                isOnDark={tone === OrderTone.Dark}
                                order={order}
                            />
                        </OrderTiles>
                    </Enter>
                )}
                <Facts shown={shown} />
            </div>
            <Enter
                aria-hidden
                beat={DRAWING_BEAT}
                className={DRAWING}
                data-drawing-area=""
                effect={EntranceEffect.Drawing}
                key={drawing}
            >
                {pictures[drawing]}
            </Enter>
        </Panel>
    );
}
