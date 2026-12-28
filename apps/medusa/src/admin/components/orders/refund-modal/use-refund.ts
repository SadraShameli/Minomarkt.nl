import { ProblemCode } from '@minomarkt/shared/problems';
import { Reason } from '@minomarkt/shared/shapes/basics';
import { OrderForStaff } from '@minomarkt/shared/shapes/order';
import type { ProblemValues } from '@minomarkt/shared/shapes/problem';
import {
    RefundPreview,
    type RefundTarget,
    RefundWhat,
    type StockAnswer,
} from '@minomarkt/shared/shapes/refund';
import { useState } from 'react';
import * as z from 'zod';

import { askShop } from '~/admin/components/access/ask-shop';
import {
    askOrders,
    ORDER_ADDRESSES,
    type OrderRefusal,
} from '~/admin/lib/orders/api';

import { type Choice, targetOf } from './target';

export const RefundStep = {
    Choose: 'choose',
    Reason: 'reason',
    Check: 'check',
} as const;
export type RefundStep = (typeof RefundStep)[keyof typeof RefundStep];

type Question = ProblemValues<typeof ProblemCode.NeedsConfirmation>;

const STALE: ReadonlySet<ProblemCode> = new Set([
    ProblemCode.ChangedMeanwhile,
    ProblemCode.ConfirmationExpired,
    ProblemCode.ConfirmationUsed,
    ProblemCode.RefundTooMuch,
]);

export interface Draft {
    readonly choice: Choice;
    readonly reason: string;
    readonly stock: readonly StockAnswer[];
}

const EMPTY: Draft = {
    choice: { amount: '', pieces: {}, what: RefundWhat.Lines },
    reason: '',
    stock: [],
};

function isAnswered(
    { stockQuestions }: RefundPreview,
    stock: readonly StockAnswer[],
): boolean {
    return stockQuestions.every(({ choiceId, lineId }) =>
        stock.some(
            (answer) =>
                answer.lineId === lineId && answer.choiceId === choiceId,
        ),
    );
}

export function useRefund(
    order: OrderForStaff,
    onRefunded: (order: OrderForStaff) => void,
) {
    const [draft, setDraft] = useState(EMPTY);
    const [isRunning, setIsRunning] = useState(false);
    const [preview, setPreview] = useState<RefundPreview | null>(null);
    const [question, setQuestion] = useState<Question | null>(null);
    const [refusal, setRefusal] = useState<OrderRefusal | null>(null);
    const [step, setStep] = useState<RefundStep>(RefundStep.Choose);

    const target = targetOf(draft.choice);

    async function forgetQuestion(): Promise<void> {
        if (question !== null) {
            setQuestion(null);
            await askShop('/admin/shop/confirmations/cancel', {
                body: { code: question.code },
            }).catch(() => null);
        }
    }

    async function alone(work: () => Promise<void>): Promise<void> {
        if (isRunning) {
            return;
        }
        setIsRunning(true);
        setRefusal(null);
        try {
            await work();
        } finally {
            setIsRunning(false);
        }
    }

    async function readPreview(
        wanted: RefundTarget,
    ): Promise<RefundPreview | null> {
        const asked = await askOrders(
            ORDER_ADDRESSES.refundPreview(order.id),
            RefundPreview,
            { body: { target: wanted } },
        );
        if (asked.outcome === 'answered') {
            setPreview(asked.answer);
            return asked.answer;
        }
        setPreview(null);
        if (asked.outcome === 'refused') {
            setRefusal(asked.refusal);
        }
        return null;
    }

    async function startAgain(cause: OrderRefusal): Promise<void> {
        setQuestion(null);
        if (target !== null) {
            const fresh = await readPreview(target);
            setStep(fresh === null ? RefundStep.Choose : RefundStep.Reason);
            if (fresh === null) {
                return;
            }
        }
        setRefusal(cause);
    }

    async function ask(from: RefundPreview): Promise<void> {
        const asked = await askOrders(
            ORDER_ADDRESSES.refund(order.id),
            z.unknown(),
            {
                body: {
                    previewKey: from.key,
                    reason: draft.reason,
                    stock: draft.stock,
                    target: from.target,
                    work: 'refund',
                },
            },
        );
        if (asked.outcome === 'asked') {
            setQuestion(asked.question);
            setStep(RefundStep.Check);
        } else if (asked.outcome === 'refused') {
            const { problem } = asked.refusal;
            if (problem?.code === ProblemCode.ChangedMeanwhile) {
                await startAgain({
                    ...asked.refusal,
                    key: 'refund.newPreview',
                    values: {},
                });
            } else {
                setRefusal(asked.refusal);
            }
        }
    }

    async function send({ code }: Question): Promise<void> {
        const asked = await askOrders(
            ORDER_ADDRESSES.refund(order.id),
            OrderForStaff,
            { body: { confirmation: code } },
        );
        if (asked.outcome === 'answered') {
            setQuestion(null);
            onRefunded(asked.answer);
        } else if (asked.outcome === 'refused') {
            const { problem } = asked.refusal;
            if (problem !== null && STALE.has(problem.code)) {
                await startAgain(asked.refusal);
            } else {
                setRefusal(asked.refusal);
            }
        }
    }

    return {
        ask: () =>
            alone(async () => {
                if (preview !== null) {
                    await ask(preview);
                }
            }),
        back: () => {
            setRefusal(null);
            setStep(
                step === RefundStep.Check
                    ? RefundStep.Reason
                    : RefundStep.Choose,
            );
            void forgetQuestion();
        },
        change: (changes: Partial<Draft>) => {
            setDraft((before) => ({ ...before, ...changes }));
            setRefusal(null);
            if (changes.choice !== undefined) {
                setPreview(null);
            }
        },
        confirm: () =>
            alone(async () => {
                if (question !== null) {
                    await send(question);
                }
            }),
        draft,
        forgetQuestion,
        isReadyToCheck:
            preview !== null &&
            Reason.safeParse(draft.reason).success &&
            isAnswered(preview, draft.stock),
        isRunning,
        isTargetFilled: target !== null,
        look: () =>
            alone(async () => {
                if (target !== null && (await readPreview(target)) !== null) {
                    setStep(RefundStep.Reason);
                }
            }),
        preview,
        question,
        refusal,
        step,
    };
}

export type Refund = ReturnType<typeof useRefund>;
