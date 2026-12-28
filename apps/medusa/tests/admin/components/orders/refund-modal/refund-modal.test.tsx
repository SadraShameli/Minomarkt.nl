import {
    bodiesTo,
    type PretendFetch,
} from '@minomarkt/medusa/tests/admin/pretend-shop';
import { inventFacts } from '@minomarkt/medusa/tests/workflows/staff-orders/invent-facts';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import type { RefundPreview } from '@minomarkt/shared/shapes/refund';
import {
    AmountPart,
    OrderState,
    PayMethod,
    RefundWay,
} from '@minomarkt/shared/values/order';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { ByHand } from '~/admin/components/orders/refund-modal/by-hand';
import { RefundModal } from '~/admin/components/orders/refund-modal/refund-modal';
import {
    readCents,
    targetOf,
} from '~/admin/components/orders/refund-modal/target';
import { assembleOrder } from '~/workflows/staff-orders/read/read-order';

const { prompt } = vi.hoisted(() => ({ prompt: vi.fn() }));

vi.mock('~/admin/components/access/ask-question', () => ({
    askQuestion: prompt,
}));

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

const ask = vi.fn<PretendFetch>();
const onRefunded = vi.fn();
const order: OrderForStaff = assembleOrder(inventFacts());

const PREVIEW: RefundPreview = {
    amountCents: 545,
    cancelsOrder: false,
    chargedBackCents: 0,
    key: 'preview-one',
    leftAfterCents: 545,
    lines: [],
    messages: [],
    orderId: order.id,
    owedDifferenceCents: 0,
    paidCents: 1090,
    payments: [
        {
            amountCents: 545,
            method: PayMethod.Ideal,
            waitsUntil: null,
            way: RefundWay.Online,
        },
    ],
    pointsGivenBack: 3,
    pointsTakenOff: 5,
    rates: [
        {
            baseCents: 500,
            couponCents: 0,
            grossCents: 545,
            netCents: 545,
            packageCents: 0,
            part: AmountPart.Goods,
            pointsCents: 0,
            vatCents: 45,
            vatRate: 900,
        },
    ],
    refundedBeforeCents: 0,
    stateAfter: OrderState.Received,
    stockQuestions: [],
    target: {
        lines: [{ lineId: 'line_soup', pieces: 1 }],
        what: 'lines',
    },
};

const QUESTION = {
    code: ProblemCode.NeedsConfirmation,
    values: {
        code: 'invented-code',
        expiresAt: '2027-01-09T12:05:00.000Z',
        lines: ['Je kunt dit niet terugdraaien.'],
        orders: null,
    },
};

const Sent = z.record(z.string(), z.unknown());
type Sent = z.infer<typeof Sent>;

let previews: RefundPreview[];
let answers: { body: unknown; status: number }[];

function sentTo(end: string): Sent[] {
    return bodiesTo(ask, end).map((body) => Sent.parse(body));
}

function show(shown: OrderForStaff = order): void {
    render(
        <QueryClientProvider client={new QueryClient()}>
            <RefundModal
                onClose={vi.fn()}
                onRefunded={onRefunded}
                order={shown}
            />
        </QueryClientProvider>,
    );
}

function press(name: string): void {
    fireEvent.click(screen.getByRole('button', { name }));
}

async function toReason(): Promise<void> {
    fireEvent.change(screen.getByLabelText('Soep'), {
        target: { value: '1' },
    });
    press('refund.next');
    fireEvent.change(await screen.findByLabelText('refund.reason'), {
        target: { value: 'Soep was op' },
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    previews = [];
    answers = [];
    vi.stubGlobal('fetch', ask);
    ask.mockImplementation(async (address, request) => {
        if (address.endsWith('/preview')) {
            const isAll = String(request.body).includes('"all"');
            return Response.json((isAll ? null : previews.shift()) ?? PREVIEW);
        }
        const next = answers.shift() ?? { body: {}, status: 200 };
        return Response.json(next.body, { status: next.status });
    });
});

describe('what is given back', () => {
    it.each([
        ['7,50', 750],
        ['€ 7.5', 750],
        ['12', 1200],
        ['7,505', null],
        ['-3', null],
    ])('reads %s', (text, cents) => {
        expect(readCents(text)).toBe(cents);
    });

    it('asks no amounts once everything went back', () => {
        show({ ...order, leftToRefundCents: 0 });
        expect(sentTo('/refund/preview')).toEqual([]);
    });

    it('is nothing yet without a dish or an amount', () => {
        const empty = { amount: '', pieces: { line_soup: 0 } };
        expect(targetOf({ ...empty, what: 'lines' })).toBeNull();
        expect(targetOf({ ...empty, what: 'amount' })).toBeNull();
        expect(targetOf({ ...empty, what: 'all' })).toEqual({ what: 'all' });
    });

    it('shows the price of one piece after discount', () => {
        expect(Object.values(order.nextPieceCents)).toEqual([545]);
    });
});

describe('the refund window', () => {
    it('sends only what stood in the last preview', async () => {
        answers = [
            { body: QUESTION, status: 409 },
            { body: order, status: 200 },
        ];
        show();
        await toReason();
        press('refund.check');
        const confirm = await screen.findByRole('button', {
            name: 'refund.confirm',
        });
        expect(screen.getByText('refund.pointsBack')).toBeTruthy();
        expect(screen.getByText('refund.vat')).toBeTruthy();
        expect(screen.getByText('refund.noMessage')).toBeTruthy();
        fireEvent.click(confirm);
        await waitFor(() => expect(onRefunded).toHaveBeenCalledOnce());
        expect(sentTo('/refund')).toEqual([
            {
                previewKey: 'preview-one',
                reason: 'Soep was op',
                stock: [],
                target: PREVIEW.target,
                work: 'refund',
            },
            { confirmation: 'invented-code' },
        ]);
    });

    it('asks a new preview after a change, and keeps the reason', async () => {
        previews = [PREVIEW, { ...PREVIEW, key: 'preview-two' }];
        show();
        await toReason();
        press('refund.back');
        fireEvent.change(screen.getByLabelText('Soep'), {
            target: { value: '2' },
        });
        press('refund.next');
        const reason =
            await screen.findByLabelText<HTMLTextAreaElement>('refund.reason');
        expect(reason.value).toBe('Soep was op');
        expect(
            sentTo('/preview').filter(({ target }) =>
                JSON.stringify(target).includes('lines'),
            ),
        ).toHaveLength(2);
    });

    it('waits until the question about stock is answered', async () => {
        previews = [
            {
                ...PREVIEW,
                stockQuestions: [
                    {
                        choiceId: null,
                        lineId: 'line_soup',
                        name: 'Soep',
                        pieces: 1,
                    },
                ],
            },
        ];
        answers = [{ body: QUESTION, status: 409 }];
        show();
        await toReason();
        const check = screen.getByRole('button', { name: 'refund.check' });
        expect(check.hasAttribute('disabled')).toBe(true);
        fireEvent.click(screen.getByRole('radio', { name: 'refund.no' }));
        fireEvent.click(check);
        await screen.findByRole('button', { name: 'refund.confirm' });
        expect(sentTo('/refund')[0]?.stock).toEqual([
            { backInStock: false, choiceId: null, lineId: 'line_soup' },
        ]);
    });

    it('opens the new preview when another owner was first', async () => {
        previews = [PREVIEW, { ...PREVIEW, key: 'preview-two' }];
        answers = [
            {
                body: {
                    code: ProblemCode.ChangedMeanwhile,
                    values: {
                        at: null,
                        person: null,
                        start: null,
                        state: null,
                    },
                },
                status: 409,
            },
            { body: QUESTION, status: 409 },
        ];
        show();
        await toReason();
        press('refund.check');
        expect(await screen.findByText('refund.newPreview')).toBeTruthy();
        expect(onRefunded).not.toHaveBeenCalled();
        press('refund.check');
        await screen.findByRole('button', { name: 'refund.confirm' });
        expect(sentTo('/refund')[1]?.previewKey).toBe('preview-two');
    });

    it('says it otherwise when the owner gives the money', async () => {
        previews = [
            {
                ...PREVIEW,
                payments: [
                    {
                        amountCents: 545,
                        method: null,
                        waitsUntil: null,
                        way: RefundWay.ByHand,
                    },
                ],
            },
        ];
        answers = [{ body: QUESTION, status: 409 }];
        show();
        await toReason();
        press('refund.check');
        expect(
            await screen.findByRole('button', { name: 'refund.confirmByHand' }),
        ).toBeTruthy();
        expect(screen.getByText('refund.giveYourself')).toBeTruthy();
    });
});

describe('money given back by hand', () => {
    it('is recorded with day and reason, never above what is left', async () => {
        prompt.mockResolvedValue(true);
        answers = [
            { body: QUESTION, status: 409 },
            { body: order, status: 200 },
        ];
        const onRecorded = vi.fn();
        render(
            <ByHand
                onClose={vi.fn()}
                onRecorded={onRecorded}
                order={order}
                refundId="refrec_one"
            />,
        );
        const amount = screen.getByLabelText<HTMLInputElement>('refund.amount');
        expect(amount.value).toBe('10,90');
        fireEvent.change(screen.getByLabelText('refund.reason'), {
            target: { value: 'Contant gegeven' },
        });
        const record = screen.getByRole('button', { name: 'byHand.record' });
        fireEvent.change(amount, { target: { value: '10,91' } });
        expect(record.hasAttribute('disabled')).toBe(true);
        fireEvent.change(amount, { target: { value: '5,45' } });
        fireEvent.click(record);
        await waitFor(() => expect(onRecorded).toHaveBeenCalledOnce());
        expect(sentTo('/refund')[0]).toMatchObject({
            amountCents: 545,
            reason: 'Contant gegeven',
            triesAgain: 'refrec_one',
            work: 'by_hand',
        });
    });
});
