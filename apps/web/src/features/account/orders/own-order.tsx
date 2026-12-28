'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import { useQuery } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import type { ReactNode } from 'react';

import { Digits } from '~/components/motion/digits';
import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ArrowLink } from '~/components/page/arrow-link';
import { PageTitle } from '~/components/page/page-title';
import { Panel, PanelTone } from '~/components/page/panels';
import { Parts } from '~/components/page/parts';
import { ACCOUNT_PICTURED } from '~/features/account/frame/account-looks';
import { PickupDay } from '~/features/account/pickup-day';
import { OrderAmounts } from '~/features/order/order-amounts';
import { OrderButtonItems } from '~/features/order/order-buttons';
import { OrderExtra, OrderTone } from '~/features/order/order-kinds';
import { OrderLines } from '~/features/order/order-lines';
import { usePictures } from '~/features/order/order-pictures';
import { shownOrder } from '~/features/order/order-query';
import { OrderSteps } from '~/features/order/order-steps';
import { OrderTiles } from '~/features/order/order-tile';
import type { ShownOrder } from '~/features/order/shown-order';
import { ReceiptLinks } from '~/features/receipt';
import { useAskedAgain } from '~/lib/query/handed-over';
import { cn } from '~/lib/utils';

const [TITLE_BEAT, DATE_BEAT, TEXT_BEAT, MOMENT_BEAT, STEPS_BEAT] = beatsOf([
    EntranceEffect.Title,
    EntranceEffect.Rise,
    EntranceEffect.Rise,
    EntranceEffect.Card,
    EntranceEffect.Rise,
]);

const CARD =
    'min-w-0 rounded-[24px] bg-white px-4 pt-[18px] pb-5 has-[>h2:only-child]:hidden desktop:rounded-[32px] desktop:px-8 desktop:pt-7 desktop:pb-8';

const CARD_TITLE =
    'mb-space-11-12 text-[23px] leading-[1.05] font-extrabold tracking-[-0.02em] desktop:text-[28px]';

const POINTS_LINES: ReadonlySet<OrderExtra> = new Set([
    OrderExtra.PointsEarned,
    OrderExtra.PointsExpected,
    OrderExtra.PointsGivenBack,
    OrderExtra.PointsTakenOff,
]);

export interface OrderTexts {
    readonly collector: string;
    readonly lines: string;
    readonly note: string;
    readonly phone: string;
    readonly pickup: string;
    readonly receipts: string;
    readonly reviews: string;
    readonly reviewsText: string;
}

interface OwnOrderProps {
    readonly number: string;
    readonly owner: Id;
}

function useOwnOrder({ number, owner }: OwnOrderProps) {
    return useQuery({
        ...shownOrder({ key: null, number }, owner, useLocale()),
        ...useAskedAgain(),
    }).data;
}

function OrderCard({
    children,
    title,
}: {
    readonly children: ReactNode;
    readonly title?: string;
}) {
    return (
        <Enter className={CARD} effect={EntranceEffect.Card}>
            {title && <h2 className={CARD_TITLE}>{title}</h2>}
            {children}
        </Enter>
    );
}

export function OwnOrderPanel({
    children,
    className,
    picture,
    ...asked
}: OwnOrderProps & {
    readonly children: ReactNode;
    readonly className: string;
    readonly picture: ReactNode;
}) {
    const shown = useOwnOrder(asked);
    const hasPicture = shown?.steps.length === 0;

    return (
        <Panel
            className={cn(className, hasPicture && ACCOUNT_PICTURED)}
            tone={
                shown?.tone === OrderTone.Dark ? PanelTone.Dark : PanelTone.Sand
            }
        >
            {children}
            {hasPicture && picture}
        </Panel>
    );
}

export function OwnOrderOpening({
    back,
    numberText,
    ...asked
}: OwnOrderProps & {
    readonly back: ReactNode;
    readonly numberText: string;
}) {
    const shown = useOwnOrder(asked);
    if (shown === undefined) {
        return back;
    }
    const { pickup, steps, text, title } = shown;

    return (
        <>
            {back}
            <div className="grid gap-[calc(11px+var(--account-room)*0.032)] desktop:gap-6">
                <div>
                    <PageTitle beat={TITLE_BEAT} title={title} />
                    <Enter
                        beat={DATE_BEAT}
                        className="mt-[11px] text-[16px] desktop:mt-5 desktop:text-[20px]"
                        effect={EntranceEffect.Rise}
                        render={<p />}
                    >
                        <Parts
                            parts={[
                                numberText,
                                shown.placedAt.date,
                                shown.placedAt.time,
                            ]}
                        />
                    </Enter>
                    <Enter
                        beat={TEXT_BEAT}
                        className="mt-2 max-w-[34em] text-[16px] text-pretty desktop:text-[20px]"
                        effect={EntranceEffect.Rise}
                        render={<p />}
                        role="status"
                    >
                        {text}
                    </Enter>
                </div>
                {pickup && (
                    <Enter
                        beat={MOMENT_BEAT}
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3.5 rounded-[24px] bg-white px-4 py-[calc(9px+var(--account-room)*0.032)] text-primary-950 desktop:w-fit desktop:min-w-[360px] desktop:gap-x-8 desktop:rounded-[32px] desktop:px-8 desktop:py-[calc(16px+var(--account-room)*0.037)]"
                        effect={EntranceEffect.Card}
                    >
                        <h2 className="self-end text-[15px] leading-[1.3] desktop:text-[18px]">
                            {pickup.label}
                        </h2>
                        <p className="col-start-2 row-span-2 row-start-1 text-[clamp(24px,6.7vw,37px)] leading-none font-extrabold tracking-[-0.03em] whitespace-nowrap tabular-nums desktop:text-[44px]">
                            <Digits>{pickup.clock}</Digits>
                        </p>
                        <p className="self-start text-[16px] leading-[1.3] font-bold desktop:text-[20px]">
                            <PickupDay {...pickup.shownDay} />
                        </p>
                    </Enter>
                )}
            </div>
            {steps.length > 0 && (
                <Enter
                    beat={STEPS_BEAT}
                    className="mt-[calc(11px+var(--account-room)*0.032)] desktop:mt-[calc(14px+var(--account-room)*0.18)]"
                    effect={EntranceEffect.Rise}
                >
                    <OrderSteps steps={steps} />
                </Enter>
            )}
        </>
    );
}

type ShownExtra = ShownOrder['extras'][number];

function Buttons({
    buttons,
    number,
}: Pick<OwnOrderProps, 'number'> & {
    readonly buttons: ShownExtra['buttons'];
}) {
    return (
        buttons.length > 0 && (
            <OrderTiles>
                <OrderButtonItems
                    buttons={buttons}
                    order={{ key: null, number }}
                />
            </OrderTiles>
        )
    );
}

function PickupDetails({
    shown: { contact, note },
    texts,
}: {
    readonly shown: ShownOrder;
    readonly texts: OrderTexts;
}) {
    const rows = [
        { label: texts.collector, value: contact.name },
        { direction: 'ltr', label: texts.phone, value: contact.phone },
        { label: texts.note, value: note },
    ].filter(({ value }) => value);

    return (
        rows.length > 0 && (
            <OrderCard title={texts.pickup}>
                <dl>
                    {rows.map(({ direction, label, value }) => (
                        <div
                            className="flex justify-between gap-space-16-20 py-[5px]"
                            key={label}
                        >
                            <dt>{label}</dt>
                            <dd className="min-w-0 text-end font-bold wrap-anywhere">
                                <bdi dir={direction}>{value}</bdi>
                            </dd>
                        </div>
                    ))}
                </dl>
            </OrderCard>
        )
    );
}

function PointsLines({ lines }: { readonly lines: readonly ShownExtra[] }) {
    const { coin } = usePictures();

    return (
        lines.length > 0 && (
            <div className="mt-space-16-18 flex items-center gap-space-12-14 text-16-17 leading-[1.3]">
                {coin}
                <div>
                    {lines.map(({ kind, text }) => (
                        <p key={kind}>{text}</p>
                    ))}
                </div>
            </div>
        )
    );
}

export function OwnOrder({
    texts,
    ...asked
}: OwnOrderProps & { readonly texts: OrderTexts }) {
    const shown = useOwnOrder(asked);
    if (shown === undefined) {
        return null;
    }
    const { buttons, entries, extras, number, reviews, sums } = shown;
    const points = extras.filter(({ kind }) => POINTS_LINES.has(kind));
    const others = extras.filter(({ kind }) => !POINTS_LINES.has(kind));

    return (
        <div className="grid gap-[11px] desktop:gap-5 min-[1181px]:grid-cols-[minmax(0,1fr)_420px] min-[1181px]:items-start">
            <div className="grid min-w-0 gap-[11px] desktop:gap-5">
                {others.map((extra) => (
                    <OrderCard key={extra.kind}>
                        <p className="font-bold">{extra.text}</p>
                        {extra.buttons.length > 0 && (
                            <div className="mt-space-12-14">
                                <Buttons
                                    buttons={extra.buttons}
                                    number={number}
                                />
                            </div>
                        )}
                    </OrderCard>
                ))}
                <OrderCard title={texts.lines}>
                    <OrderLines entries={entries} />
                </OrderCard>
            </div>
            <div className="grid min-w-0 gap-[11px] desktop:gap-5 narrow:grid-cols-2 narrow:items-start narrow:*:only:col-span-full">
                <OrderCard>
                    <OrderAmounts sums={sums} />
                    <PointsLines lines={points} />
                    <div className="mt-space-16-20">
                        <Buttons buttons={buttons} number={number} />
                    </div>
                </OrderCard>
                <PickupDetails shown={shown} texts={texts} />
                {shown.receivedAt !== null && (
                    <OrderCard title={texts.receipts}>
                        <ReceiptLinks order={shown} />
                    </OrderCard>
                )}
                {reviews.length > 0 && (
                    <OrderCard title={texts.reviews}>
                        <p className="mb-space-9-10">{texts.reviewsText}</p>
                        <ul>
                            {reviews.map(({ name, url }) => (
                                <li key={url}>
                                    <ArrowLink link={{ title: name, url }} />
                                </li>
                            ))}
                        </ul>
                    </OrderCard>
                )}
            </div>
        </div>
    );
}
