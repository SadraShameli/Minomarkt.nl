import { timeOf } from '@minomarkt/shared/dates';
import {
    ProblemCode,
    type ProblemValues,
    type ShopProblem,
} from '@minomarkt/shared/problems';
import { OrderState } from '@minomarkt/shared/values/order';
import * as z from 'zod';

import { askShop } from '../../components/access/ask-shop.ts';
import { orders } from '../../i18n/orders.ts';

export const RefusalKind = {
    Done: 'done',
    Refreshed: 'refreshed',
    AtTime: 'at_time',
    AtField: 'at_field',
    Waiting: 'waiting',
    TryAgain: 'try_again',
    AskAgain: 'ask_again',
    Shown: 'shown',
    NoAnswer: 'no_answer',
} as const;

export type RefusalKind = (typeof RefusalKind)[keyof typeof RefusalKind];

export interface OrderRefusal {
    readonly key: string;
    readonly kind: RefusalKind;
    readonly problem: ShopProblem | null;
    readonly values: Readonly<Record<string, number | string>>;
}

type Question = ProblemValues<typeof ProblemCode.NeedsConfirmation>;

export type OrderAnswer<Content> =
    | { readonly answer: Content; readonly outcome: 'answered' }
    | { readonly outcome: 'asked'; readonly question: Question }
    | { readonly outcome: 'refused'; readonly refusal: OrderRefusal };

type StateOfNow = ProblemValues<typeof ProblemCode.AlreadyDone>;

const CENTS_IN_EURO = 100;
const ORDERS = '/admin/shop/orders';
const DAYS = '/admin/shop/pickup/days';

export const ORDER_ADDRESSES = {
    board: '/admin/shop/board',
    cancelMany: `${ORDERS}/cancel`,
    days: DAYS,
    day: (day: string) => `${DAYS}/${day}` as const,
    closeDay: (day: string) => `${DAYS}/${day}/close` as const,
    reopenDay: (day: string) => `${DAYS}/${day}/reopen` as const,
    enter: ORDERS,
    handOverMany: `${ORDERS}/hand-over`,
    menu: `${ORDERS}/menu`,
    search: (question: URLSearchParams) =>
        `${ORDERS}/search?${question}` as const,
    stepMany: `${ORDERS}/steps`,
    order: (id: string) => `${ORDERS}/${id}` as const,
    cancel: (id: string) => `${ORDERS}/${id}/cancel` as const,
    change: (id: string) => `${ORDERS}/${id}/change` as const,
    changePreview: (id: string) => `${ORDERS}/${id}/change/preview` as const,
    correctStep: (id: string) => `${ORDERS}/${id}/correct-step` as const,
    delay: (id: string) => `${ORDERS}/${id}/delay` as const,
    move: (id: string) => `${ORDERS}/${id}/move` as const,
    notes: (id: string) => `${ORDERS}/${id}/notes` as const,
    refund: (id: string) => `${ORDERS}/${id}/refund` as const,
    refundPreview: (id: string) => `${ORDERS}/${id}/refund/preview` as const,
    step: (id: string) => `${ORDERS}/${id}/step` as const,
} as const;

const KINDS: Readonly<Partial<Record<ProblemCode, RefusalKind>>> = {
    [ProblemCode.AlreadyDone]: RefusalKind.Done,
    [ProblemCode.NotPossibleNow]: RefusalKind.Refreshed,
    [ProblemCode.ChangedMeanwhile]: RefusalKind.Refreshed,
    [ProblemCode.TimeFull]: RefusalKind.AtTime,
    [ProblemCode.TimeNotOffered]: RefusalKind.AtTime,
    [ProblemCode.DayClosed]: RefusalKind.AtTime,
    [ProblemCode.RefundTooMuch]: RefusalKind.AtField,
    [ProblemCode.RefundWaiting]: RefusalKind.Waiting,
    [ProblemCode.RefundRefused]: RefusalKind.TryAgain,
    [ProblemCode.PaymentUnanswered]: RefusalKind.TryAgain,
    [ProblemCode.ConfirmationUsed]: RefusalKind.AskAgain,
    [ProblemCode.ConfirmationExpired]: RefusalKind.AskAgain,
};

const KnownState = z.enum(OrderState);

function stateText({ at, person, state }: StateOfNow) {
    const known = KnownState.safeParse(state);
    return {
        ...(at !== null && { time: timeOf(new Date(at)) }),
        ...(person !== null && { person }),
        ...(known.success && { state: orders.states[known.data] }),
    };
}

function euros(cents: number): string {
    return new Intl.NumberFormat('nl-NL', {
        currency: 'EUR',
        style: 'currency',
    }).format(cents / CENTS_IN_EURO);
}

function hasText(code: string): code is keyof typeof orders.problems {
    return Object.hasOwn(orders.problems, code);
}

function explain(
    problem: ShopProblem,
): Pick<OrderRefusal, 'key' | 'values'> {
    switch (problem.code) {
        case ProblemCode.AlreadyDone: {
            const values = stateText(problem.values);
            const isKnown = 'person' in values && 'time' in values;
            return {
                key: isKnown
                    ? 'problems.already_done_by'
                    : 'problems.already_done',
                values,
            };
        }
        case ProblemCode.NotPossibleNow:
        case ProblemCode.ChangedMeanwhile: {
            if ('start' in problem.values && problem.values.start !== null) {
                return {
                    key: 'problems.changed_meanwhile_start',
                    values: { start: timeOf(new Date(problem.values.start)) },
                };
            }
            const values = stateText(problem.values);
            return {
                key:
                    'state' in values
                        ? `problems.${problem.code}_state`
                        : `problems.${problem.code}`,
                values,
            };
        }
        case ProblemCode.RefundTooMuch:
            return {
                key: 'problems.refund_too_much',
                values: { amount: euros(problem.values.maximumCents) },
            };
        case ProblemCode.TimeFull:
        case ProblemCode.TimeNotOffered:
            return {
                key: `problems.${problem.code}`,
                values: { start: problem.values.start },
            };
        case ProblemCode.TooManyAttempts:
            return {
                key: 'problems.too_many_attempts',
                values: { seconds: problem.values.waitSeconds },
            };
        default:
            return {
                key: hasText(problem.code)
                    ? `problems.${problem.code}`
                    : 'problems.general',
                values: {},
            };
    }
}

export function refusalOf(problem: ShopProblem | null): OrderRefusal {
    return problem === null
        ? {
              key: 'problems.general',
              kind: RefusalKind.Shown,
              problem,
              values: {},
          }
        : {
              ...explain(problem),
              kind: KINDS[problem.code] ?? RefusalKind.Shown,
              problem,
          };
}

export async function askOrders<Content>(
    address: `/admin/shop/${string}`,
    content: z.ZodType<Content>,
    options: Parameters<typeof askShop>[1] = {},
): Promise<OrderAnswer<Content>> {
    try {
        const asked = await askShop(address, options);
        if (asked.isDone) {
            return {
                answer: content.parse(asked.answer),
                outcome: 'answered',
            };
        }
        return asked.problem?.code === ProblemCode.NeedsConfirmation
            ? { outcome: 'asked', question: asked.problem.values }
            : { outcome: 'refused', refusal: refusalOf(asked.problem) };
    } catch (error) {
        if (error instanceof z.ZodError) {
            return { outcome: 'refused', refusal: refusalOf(null) };
        }
        return {
            outcome: 'refused',
            refusal: {
                key: 'problems.no_answer',
                kind: RefusalKind.NoAnswer,
                problem: null,
                values: {},
            },
        };
    }
}
