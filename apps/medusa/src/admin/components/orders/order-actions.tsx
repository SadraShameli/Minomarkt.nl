import { EllipsisHorizontal } from '@medusajs/icons';
import { Button, DropdownMenu, IconButton, Text, toast } from '@medusajs/ui';
import { amountText } from '@minomarkt/shared/amounts';
import { momentOf } from '@minomarkt/shared/dates';
import { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { AttentionKind, OrderState } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as z from 'zod';

import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';
import { useStaff } from '~/admin/components/access/use-staff';
import {
    actionsFor,
    OrderAction,
    whyNotNow,
} from '~/admin/lib/orders/actions-per-state';
import { askOrders, ORDER_ADDRESSES } from '~/admin/lib/orders/api';
import { useNow } from '~/admin/lib/orders/use-order';
import { useOrderAnswer } from '~/admin/lib/orders/use-order-answer';

import { CorrectStep } from './correct-step';

export type OrderToAct = Pick<
    OrderForStaff,
    'id' | 'number' | 'pickup' | 'state'
> &
    Partial<
        Pick<OrderForStaff, 'attention' | 'leftToRefundCents' | 'paidCents'>
    >;

export type WindowAction =
    | typeof OrderAction.Change
    | typeof OrderAction.ChangeContact
    | typeof OrderAction.Move
    | typeof OrderAction.RecordRefund
    | typeof OrderAction.Refund
    | typeof OrderAction.RefundAgain;

const DelayedOrder = OrderForStaff.extend({ isTold: z.boolean() });

interface OrderActionsProps {
    readonly onOpen: (action: WindowAction) => void;
    readonly order: OrderToAct;
}

const STEP_OF_ACTION = {
    [OrderAction.Prepare]: OrderState.Preparing,
    [OrderAction.MakeReady]: OrderState.Ready,
    [OrderAction.HandOver]: OrderState.PickedUp,
    [OrderAction.HandOverAfterAll]: OrderState.PickedUp,
    [OrderAction.NotPickedUp]: OrderState.NotPickedUp,
} as const satisfies Partial<Record<OrderAction, OrderState>>;

function isStep(action: OrderAction): action is keyof typeof STEP_OF_ACTION {
    return Object.hasOwn(STEP_OF_ACTION, action);
}

function isOnCard(action: OrderAction): boolean {
    return (
        isStep(action) ||
        action === OrderAction.Delay ||
        action === OrderAction.CancelAgain
    );
}

export function hasFailedRefund({
    attention = [],
}: Pick<OrderToAct, 'attention'>): boolean {
    return attention.some(({ kind }) => kind === AttentionKind.RefundFailed);
}

export function hasMoneyBack({
    attention = [],
}: Pick<OrderToAct, 'attention'>): boolean {
    return attention.some(({ kind }) => kind === AttentionKind.MoneyBack);
}

export function OrderActions({ onOpen, order }: OrderActionsProps) {
    const [isCorrecting, setIsCorrecting] = useState(false);
    const [running, setRunning] = useState<OrderAction | null>(null);
    const { person } = useStaff();
    const { refuse, show, take, takeAnswer } = useOrderAnswer();
    const { run } = useConfirmedAction();
    const { t } = useTranslation('orders');
    const now = useNow();
    const { id, number, pickup, state } = order;

    async function send(
        address: `/admin/shop/${string}`,
        body: Readonly<Record<string, unknown>>,
    ): Promise<void> {
        const asked = await askOrders(address, OrderForStaff, {
            body: { ...body, key: crypto.randomUUID(), seenState: state },
        });
        if (asked.outcome === 'answered') {
            take(asked.answer);
        } else if (asked.outcome === 'refused') {
            show(asked.refusal);
        }
    }

    async function delay(seenStart: string): Promise<void> {
        const asked = await askOrders(ORDER_ADDRESSES.delay(id), DelayedOrder, {
            body: { key: crypto.randomUUID(), seenStart, seenState: state },
        });
        if (asked.outcome === 'refused') {
            show(asked.refusal);
        } else if (asked.outcome === 'answered') {
            const { isTold, ...delayed } = asked.answer;
            take(delayed);
            if (!isTold) {
                toast.warning(t('answers.callCustomer'));
            }
        }
    }

    async function cancel(): Promise<void> {
        const cancelled = await run({
            address: ORDER_ADDRESSES.cancel(id),
            body: { seenState: state },
            cancelText: t('cancel.back'),
            confirmText: ({ orders }) =>
                orders !== null && orders.refundCents > 0
                    ? t('cancel.confirmPaid', {
                          amount: amountText(orders.refundCents),
                      })
                    : t('cancel.confirm'),
            onRefused: refuse,
            title: t('actions.cancel'),
        });
        if (cancelled.isDone) {
            const after = takeAnswer(cancelled.answer);
            if (after.state === OrderState.Cancelled) {
                toast.success(t('answers.cancelled'));
            } else {
                toast.warning(t('answers.cancelRunning'));
            }
        }
    }

    async function work(action: OrderAction): Promise<void> {
        if (isStep(action)) {
            await send(ORDER_ADDRESSES.step(id), {
                to: STEP_OF_ACTION[action],
            });
            return;
        }
        switch (action) {
            case OrderAction.Delay: {
                if (pickup !== null) {
                    await delay(
                        momentOf(pickup.day, pickup.start).toISOString(),
                    );
                }
                return;
            }
            case OrderAction.Cancel:
            case OrderAction.CancelAgain: {
                await cancel();
                return;
            }
            case OrderAction.CorrectStep: {
                setIsCorrecting(true);
                return;
            }
            case OrderAction.Change:
            case OrderAction.ChangeContact:
            case OrderAction.Move:
            case OrderAction.RecordRefund:
            case OrderAction.Refund:
            case OrderAction.RefundAgain: {
                onOpen(action);
            }
        }
    }

    async function press(action: OrderAction): Promise<void> {
        if (running !== null) {
            return;
        }
        setRunning(action);
        try {
            await work(action);
        } finally {
            setRunning(null);
        }
    }

    if (person === null) {
        return null;
    }
    const actions = actionsFor(
        state,
        person.role === Role.Owner ? Role.Owner : Role.Staff,
        hasFailedRefund(order),
        hasMoneyBack(order),
    ).map((action) => ({ action, reason: whyNotNow(action, order, now) }));
    const inMenu = actions.filter(({ action }) => !isOnCard(action));

    return (
        <div className="flex flex-wrap items-center gap-2">
            {actions
                .filter(({ action }) => isOnCard(action))
                .map(({ action, reason }, place) => (
                    <div className="flex items-center gap-x-2" key={action}>
                        <Button
                            disabled={
                                reason !== null ||
                                (running !== null && running !== action)
                            }
                            isLoading={running === action}
                            onClick={() => void press(action)}
                            size="small"
                            variant={place === 0 ? 'primary' : 'secondary'}
                        >
                            {t(`actions.${action}`)}
                        </Button>
                        {reason !== null && (
                            <Text className="text-ui-fg-subtle" size="small">
                                {t(reason.key, reason.values ?? {})}
                            </Text>
                        )}
                    </div>
                ))}
            {inMenu.length > 0 && (
                <DropdownMenu>
                    <DropdownMenu.Trigger asChild>
                        <IconButton
                            aria-label={t('card.more', { number })}
                            disabled={running !== null}
                            size="small"
                        >
                            <EllipsisHorizontal />
                        </IconButton>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Content align="end">
                        {inMenu.map(({ action, reason }) => (
                            <DropdownMenu.Item
                                disabled={reason !== null}
                                key={action}
                                onSelect={() => void press(action)}
                            >
                                <span className="flex flex-col">
                                    {t(`actions.${action}`)}
                                    {reason !== null && (
                                        <span className="txt-small text-ui-fg-subtle">
                                            {t(reason.key, reason.values ?? {})}
                                        </span>
                                    )}
                                </span>
                            </DropdownMenu.Item>
                        ))}
                    </DropdownMenu.Content>
                </DropdownMenu>
            )}
            {isCorrecting && (
                <CorrectStep
                    onClose={() => setIsCorrecting(false)}
                    orderId={id}
                    state={state}
                />
            )}
        </div>
    );
}
