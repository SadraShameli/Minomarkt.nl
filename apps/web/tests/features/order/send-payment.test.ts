import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { Locale } from '@minomarkt/shared/values/locale';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import { shopWordsIn } from '@minomarkt/web/tests/shop-words-in';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PaymentAnswer } from '~/features/order/actions';
import { AfterPaying, sendPayment } from '~/features/order/send-payment';

const SENT = {
    cardToken: null,
    expectedOpenCents: 2500,
    key: 'invented-press-1',
    order: { key: 'invented-key-1', number: '1001' },
};
const IDEAL = { method: PayMethod.Ideal, way: WayToPay.Online } as const;
const CASH = { method: null, way: WayToPay.Cash } as const;
const BUSY: PaymentAnswer = {
    problem: { code: ProblemCode.Busy, values: {} },
};

const submit = vi.fn<() => Promise<PaymentAnswer>>();

async function send(way: typeof CASH | typeof IDEAL = IDEAL) {
    const sending = sendPayment(
        submit,
        SENT,
        way,
        translatorIn(Locale.Dutch, 'order'),
        shopWordsIn(Locale.Dutch),
    );
    await vi.runAllTimersAsync();
    return sending;
}

function refuse(problem: ShopProblem): void {
    submit.mockResolvedValue({ problem });
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

describe('sending a payment', () => {
    it('goes on to the address of the answer', async () => {
        submit.mockResolvedValue({ next: '/next/' });
        await expect(send()).resolves.toEqual({
            after: AfterPaying.GoOn,
            next: '/next/',
        });
        expect(submit).toHaveBeenCalledExactlyOnceWith({
            ...SENT,
            method: PayMethod.Ideal,
        });
    });

    it('asks again with the same key when no answer comes', async () => {
        submit.mockRejectedValueOnce(new Error('no network'));
        submit.mockResolvedValueOnce({ next: '/next/' });
        await expect(send()).resolves.toMatchObject({ next: '/next/' });
        const [first, second] = submit.mock.calls;
        expect(second).toEqual(first);
    });

    it.each([
        { text: /geld is afgeschreven/, way: IDEAL },
        { text: /Probeer het opnieuw/, way: CASH },
    ])('stops after two tries: $text', async ({ text, way }) => {
        submit.mockResolvedValue(BUSY);
        const shown: unknown = expect.stringMatching(text);
        await expect(send(way)).resolves.toEqual({
            after: AfterPaying.Stay,
            mayHavePaid: true,
            text: shown,
        });
        expect(submit).toHaveBeenCalledTimes(2);
    });

    it('stays when the payment did not start', async () => {
        refuse({ code: ProblemCode.PaymentNotPossible, values: {} });
        await expect(send()).resolves.toMatchObject({
            after: AfterPaying.Stay,
            mayHavePaid: false,
        });
    });

    it('looks at the order again when it can no longer be paid', async () => {
        refuse({ code: ProblemCode.TimeInvalid, values: {} });
        await expect(send()).resolves.toEqual({
            after: AfterPaying.LookAgain,
        });
    });
});
