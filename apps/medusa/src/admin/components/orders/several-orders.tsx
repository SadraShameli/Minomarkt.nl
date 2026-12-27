import { Button, CommandBar, InlineTip, toast } from '@medusajs/ui';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import { OrderState } from '@minomarkt/shared/values/order';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as z from 'zod';

import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';
import { ORDER_ADDRESSES, refusalOf } from '~/admin/lib/orders/api';
import { useOrderAnswer } from '~/admin/lib/orders/use-order-answer';
import {
    CustomerToCall,
    SeveralAnswer,
    SkippedOrder,
} from '~/workflows/staff-orders/shapes';

type Chosen = Pick<OrderInShort, 'id' | 'number' | 'state'>;

interface SeveralOrdersProps {
    readonly chosen: readonly Chosen[];
    readonly onDone: () => void;
}

const CancelAnswers = z.array(
    SkippedOrder.extend({
        outcome: z.enum(['cancelled', 'running', 'skipped', 'failed']),
        toCall: CustomerToCall.nullable(),
    }),
);

interface Told {
    readonly isRunning: boolean;
    readonly number: string;
    readonly problem: SkippedOrder['problem'];
}

interface ToCall extends CustomerToCall {
    readonly number: string;
}

interface Result {
    readonly done: number;
    readonly toCall: readonly ToCall[];
    readonly told: readonly Told[];
}

const STEPS = [
    {
        address: ORDER_ADDRESSES.stepMany,
        name: 'prepare',
        shortcut: 'v',
        to: OrderState.Preparing,
    },
    {
        address: ORDER_ADDRESSES.stepMany,
        name: 'ready',
        shortcut: 'k',
        to: OrderState.Ready,
    },
    {
        address: ORDER_ADDRESSES.handOverMany,
        name: 'handOver',
        shortcut: 'o',
        to: null,
    },
    {
        address: ORDER_ADDRESSES.stepMany,
        name: 'notPickedUp',
        shortcut: 'n',
        to: OrderState.NotPickedUp,
    },
    {
        address: ORDER_ADDRESSES.cancelMany,
        name: 'cancel',
        shortcut: 'a',
        to: null,
    },
] as const;

function resultOf(answer: unknown): Result {
    const cancelled = CancelAnswers.safeParse(answer);
    if (cancelled.success) {
        return {
            done: cancelled.data.filter(
                ({ outcome }) => outcome === 'cancelled',
            ).length,
            toCall: cancelled.data.flatMap(({ number, toCall }) =>
                toCall === null ? [] : [{ ...toCall, number }],
            ),
            told: cancelled.data
                .filter(({ outcome }) => outcome !== 'cancelled')
                .map(({ number, outcome, problem }) => ({
                    isRunning: outcome === 'running',
                    number,
                    problem,
                })),
        };
    }
    const { done, skipped } = SeveralAnswer.parse(answer);
    return {
        done: done.length,
        toCall: [],
        told: skipped.map(({ number, problem }) => ({
            isRunning: false,
            number,
            problem,
        })),
    };
}

function ToldOrders({
    onClose,
    told,
}: {
    readonly onClose: () => void;
    readonly told: readonly Told[];
}) {
    const { t } = useTranslation('orders');
    return (
        <InlineTip label={t('several.skipped')} role="status" variant="warning">
            <ul>
                {told.map(({ isRunning, number, problem }) => {
                    const { key, values } = refusalOf(problem);
                    return (
                        <li key={number}>
                            #{number}:{' '}
                            {isRunning ? t('several.running') : t(key, values)}
                        </li>
                    );
                })}
            </ul>
            <Button onClick={onClose} size="small" variant="transparent">
                {t('several.close')}
            </Button>
        </InlineTip>
    );
}

function CustomersToCall({
    onClose,
    toCall,
}: {
    readonly onClose: () => void;
    readonly toCall: readonly ToCall[];
}) {
    const list = useRef<HTMLDivElement>(null);
    const { t } = useTranslation('orders');
    useEffect(() => {
        list.current?.scrollIntoView({ block: 'center' });
    }, []);
    return (
        <InlineTip
            label={t('several.toCall')}
            ref={list}
            role="status"
            variant="warning"
        >
            <ul>
                {toCall.map(({ name, number, phone }) => (
                    <li key={number}>
                        #{number} · <bdi>{name || t('several.noName')}</bdi> ·{' '}
                        {phone === '' ? (
                            t('several.noPhone')
                        ) : (
                            <a className="underline" href={`tel:${phone}`}>
                                {phone}
                            </a>
                        )}
                    </li>
                ))}
            </ul>
            <Button onClick={onClose} size="small" variant="transparent">
                {t('several.close')}
            </Button>
        </InlineTip>
    );
}

export function SeveralOrders({ chosen, onDone }: SeveralOrdersProps) {
    const [toCall, setToCall] = useState<readonly ToCall[]>([]);
    const [told, setTold] = useState<readonly Told[]>([]);
    const { isRunning, run } = useConfirmedAction();
    const { refresh, refuse } = useOrderAnswer();
    const { t } = useTranslation('orders');

    async function work({
        address,
        name,
        to,
    }: (typeof STEPS)[number]): Promise<void> {
        if (isRunning) {
            return;
        }
        setToCall([]);
        setTold([]);
        const answered = await run({
            address,
            body: {
                orders: chosen.map(({ id, state }) => ({
                    orderId: id,
                    seenState: state,
                })),
                ...(to !== null && { to }),
            },
            cancelText: t('cancel.back'),
            confirmText: t(`several.${name}`),
            onRefused: refuse,
            title: t('board.checkSelection', { count: chosen.length }),
        });
        if (!answered.isDone) {
            return;
        }
        const result = resultOf(answered.answer);
        if (result.done > 0) {
            toast.success(t('several.done', { count: result.done }));
        }
        setToCall(result.toCall);
        setTold(result.told);
        refresh();
        onDone();
    }

    return (
        <>
            {toCall.length > 0 && (
                <CustomersToCall
                    onClose={() => setToCall([])}
                    toCall={toCall}
                />
            )}
            {told.length > 0 && (
                <ToldOrders onClose={() => setTold([])} told={told} />
            )}
            <CommandBar disableAutoFocus open={chosen.length > 0}>
                <CommandBar.Bar className="max-w-[calc(100vw-1rem)] flex-wrap justify-center rounded-2xl sm:flex-nowrap sm:rounded-full">
                    <CommandBar.Value>
                        {t('board.chosen', { count: chosen.length })}
                    </CommandBar.Value>
                    {STEPS.map((step) => (
                        <CommandBar.Command
                            action={() => work(step)}
                            disabled={isRunning}
                            key={step.name}
                            label={t(`several.${step.name}`)}
                            shortcut={step.shortcut}
                        />
                    ))}
                </CommandBar.Bar>
            </CommandBar>
        </>
    );
}
