import { timeOf } from '@minomarkt/shared/dates';
import { dateText } from '@minomarkt/shared/format';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import { OrderState } from '@minomarkt/shared/values/order';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import {
    DrawingShadow,
    NamedDrawing,
} from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { Digits } from '~/components/motion/digits';
import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ArrowLink } from '~/components/page/arrow-link';
import { ButtonLink } from '~/components/page/button-link';
import { PageTitle } from '~/components/page/page-title';
import { Panel, PanelTone } from '~/components/page/panels';
import { Parts } from '~/components/page/parts';
import { pickupDayTexts } from '~/features/account/dates';
import { AccountFrame } from '~/features/account/frame/account-frame';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { SignOutOnPhone } from '~/features/account/frame/sign-out-on-phone';
import { orderNumberText } from '~/features/account/order-number';
import { PickupDay } from '~/features/account/pickup-day';
import {
    OrderAmounts,
    type OrderAround,
    OrderExtra,
    type OrderExtraLine,
    OrderLines,
    orderState,
    type OrderStateView,
    OrderSteps,
    OrderTone,
} from '~/features/order';
import { OrderButtons } from '~/features/order/order-buttons';
import { ReceiptLinks } from '~/features/receipt';
import { pickupClockText } from '~/lib/dutch';
import { routes } from '~/lib/routes';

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

const ORDERS = accountAddress(AccountSection.Orders);

export function BackLink() {
    const t = useTranslations('account.frame.titles');

    return (
        <Enter
            className="mt-[calc(-4px-var(--account-room)*0.032)] mb-0.5 w-fit desktop:mt-[calc(var(--account-room)*-0.067)] desktop:mb-[calc(4px+var(--account-room)*0.027)]"
            effect={EntranceEffect.Rise}
        >
            <ArrowLink isBack link={{ title: t('orders'), url: ORDERS }} />
        </Enter>
    );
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

interface OrderPartProps {
    readonly order: OrderView;
    readonly state: OrderStateView;
}

function OrderOpening({ order, state }: OrderPartProps) {
    const locale = useLocale();
    const t = useTranslations('account');
    const { number, pickup, placedAt } = order;
    const { momentLabel, steps, text, title } = state;

    return (
        <>
            <BackLink />
            <div className="grid gap-[calc(11px+var(--account-room)*0.032)] desktop:grid-cols-[minmax(0,1fr)_auto] desktop:items-end desktop:gap-x-14 desktop:gap-y-8 narrow:grid-cols-1">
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
                                t('orders.number', {
                                    number: orderNumberText(number, locale),
                                }),
                                dateText(placedAt, locale),
                                timeOf(new Date(placedAt)),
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
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3.5 rounded-[24px] bg-white px-4 py-[calc(9px+var(--account-room)*0.032)] text-primary-950 desktop:min-w-[360px] desktop:gap-x-8 desktop:rounded-[32px] desktop:px-8 desktop:py-[calc(16px+var(--account-room)*0.037)]"
                        effect={EntranceEffect.Card}
                    >
                        <h2 className="self-end text-[15px] leading-[1.3] desktop:text-[18px]">
                            {momentLabel}
                        </h2>
                        <p className="col-start-2 row-span-2 row-start-1 text-[clamp(24px,6.7vw,37px)] leading-none font-extrabold tracking-[-0.03em] whitespace-nowrap tabular-nums desktop:text-[44px]">
                            <Digits>{pickupClockText(pickup, locale)}</Digits>
                        </p>
                        <p className="self-start text-[16px] leading-[1.3] font-bold desktop:text-[20px]">
                            <PickupDay
                                {...pickupDayTexts(t, {
                                    day: pickup.day,
                                    locale,
                                })}
                            />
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

function ExtraLines({
    lines,
    order,
}: {
    readonly lines: readonly OrderExtraLine[];
    readonly order: OrderView;
}) {
    return lines.map(({ buttons, kind, text }) => (
        <OrderCard key={kind}>
            <p className="font-bold">{text}</p>
            {buttons.length > 0 && (
                <div className="mt-space-12-14">
                    <OrderButtons
                        access={{ key: null, number: order.number }}
                        buttons={buttons}
                    />
                </div>
            )}
        </OrderCard>
    ));
}

function PickupDetails({
    order: { contact, note },
}: Pick<OrderPartProps, 'order'>) {
    const t = useTranslations('account.orders.details');
    const rows = [
        {
            label: t('collector'),
            value: `${contact.firstName} ${contact.lastName}`.trim(),
        },
        { direction: 'ltr', label: t('phone'), value: contact.phone },
        { label: t('note'), value: note },
    ].filter(({ value }) => value);

    return (
        rows.length > 0 && (
            <OrderCard title={t('pickup')}>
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

function ReviewLinks({
    order: { lines, state },
}: Pick<OrderPartProps, 'order'>) {
    const t = useTranslations('account.orders.review');
    const dishes = new Map(
        lines.flatMap(({ address, localAddress, name }) =>
            address === null
                ? []
                : [[routes.dish({ address, localAddress }), name] as const],
        ),
    );

    return (
        state === OrderState.PickedUp &&
        dishes.size > 0 && (
            <OrderCard title={t('title')}>
                <p className="mb-space-9-10">{t('text')}</p>
                <ul>
                    {[...dishes].map(([address, name]) => (
                        <li key={address}>
                            <ArrowLink
                                link={{
                                    title: name,
                                    url: `${address}#reviews`,
                                }}
                            />
                        </li>
                    ))}
                </ul>
            </OrderCard>
        )
    );
}

function PointsLines({ lines }: { readonly lines: readonly OrderExtraLine[] }) {
    return (
        lines.length > 0 && (
            <div className="mt-space-16-18 flex items-center gap-space-12-14 text-16-17 leading-[1.3]">
                <NamedDrawing
                    className="flex-none [&_svg]:size-11"
                    name={DrawingName.Coin}
                    shadow={DrawingShadow.Small}
                />
                <div>
                    {lines.map(({ kind, text }) => (
                        <p key={kind}>{text}</p>
                    ))}
                </div>
            </div>
        )
    );
}

interface OrderPageProps {
    readonly around: OrderAround;
    readonly order: OrderView;
    readonly showsPoints: boolean;
}

export function OrderPage({ around, order, showsPoints }: OrderPageProps) {
    const t = useTranslations('account.orders.details');
    const state = orderState(order, around);
    const access = { key: null, number: order.number };
    const isPoints = ({ kind }: OrderExtraLine) => POINTS_LINES.has(kind);

    return (
        <AccountFrame
            drawing={state.steps.length > 0 ? undefined : DrawingName.Bag}
            opening={<OrderOpening order={order} state={state} />}
            section={AccountSection.Order}
            showsPoints={showsPoints}
            tone={
                state.tone === OrderTone.Dark ? PanelTone.Dark : PanelTone.Sand
            }
        >
            <Panel tone={PanelTone.Light}>
                <div className="grid gap-[11px] desktop:gap-5 min-[1181px]:grid-cols-[minmax(0,1fr)_420px] min-[1181px]:items-start">
                    <div className="grid min-w-0 gap-[11px] desktop:gap-5">
                        <ExtraLines
                            lines={state.extras.filter(
                                (line) => !isPoints(line),
                            )}
                            order={order}
                        />
                        <OrderCard title={t('lines')}>
                            <OrderLines view={order} />
                        </OrderCard>
                    </div>
                    <div className="grid min-w-0 gap-[11px] desktop:gap-5 narrow:grid-cols-2 narrow:items-start narrow:*:only:col-span-full">
                        <OrderCard>
                            <OrderAmounts view={order} />
                            <PointsLines
                                lines={state.extras.filter(isPoints)}
                            />
                            <div className="mt-space-16-20">
                                <OrderButtons
                                    access={access}
                                    buttons={state.buttons}
                                />
                            </div>
                        </OrderCard>
                        <PickupDetails order={order} />
                        {order.receivedAt !== null && (
                            <OrderCard title={t('receipts')}>
                                <ReceiptLinks order={order} />
                            </OrderCard>
                        )}
                        <ReviewLinks order={order} />
                    </div>
                </div>
                <SignOutOnPhone />
            </Panel>
        </AccountFrame>
    );
}

export function OrderNotFound({
    showsPoints,
}: Pick<OrderPageProps, 'showsPoints'>) {
    const t = useTranslations('account.orders');

    return (
        <AccountFrame
            drawing={DrawingName.Bag}
            opening={
                <>
                    <BackLink />
                    <PageTitle beat={TITLE_BEAT} title={t('notFound')} />
                </>
            }
            section={AccountSection.Order}
            showsPoints={showsPoints}
        >
            <Panel tone={PanelTone.Light}>
                <p className="text-pretty desktop:text-[20px]">{t('text')}</p>
                <ButtonLink
                    className="mt-space-20-24"
                    href={ORDERS}
                    variant="dark"
                >
                    {t('all')}
                </ButtonLink>
                <SignOutOnPhone />
            </Panel>
        </AccountFrame>
    );
}
