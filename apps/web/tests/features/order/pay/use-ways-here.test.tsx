import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useWaysHere } from '~/features/order/pay/use-ways-here';
import { wayOf } from '~/features/order/pay/ways-to-pay';

const ALL = {
    payMethods: [PayMethod.ApplePay, PayMethod.Ideal],
    waysToPay: [WayToPay.Online, WayToPay.Cash],
};
const APPLE_PAY = wayOf(PayMethod.ApplePay);

function waysFor(...asked: Parameters<typeof useWaysHere>) {
    return renderHook(() => useWaysHere(...asked)).result.current;
}

function giveApplePay(canPay: boolean): void {
    vi.stubGlobal('ApplePaySession', { canMakePayments: () => canPay });
}

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('the ways to pay on this device', () => {
    it('keeps Apple Pay where it works', () => {
        giveApplePay(true);
        expect(waysFor(ALL, APPLE_PAY)).toEqual({
            chosen: APPLE_PAY,
            ways: ALL,
        });
    });

    it.each([
        ['is missing', () => undefined],
        ['cannot pay', () => giveApplePay(false)],
    ])('takes the first shown way where Apple Pay %s', (_, prepare) => {
        prepare();
        expect(waysFor(ALL, APPLE_PAY)).toEqual({
            chosen: wayOf(PayMethod.Ideal),
            ways: { ...ALL, payMethods: [PayMethod.Ideal] },
        });
    });

    it('chooses nothing when no way is left', () => {
        const ways = {
            payMethods: [PayMethod.ApplePay],
            waysToPay: [WayToPay.Online],
        };
        expect(waysFor(ways, APPLE_PAY).chosen).toBeNull();
    });

    it('leaves another choice alone', () => {
        const cash = wayOf(WayToPay.Cash);
        expect(waysFor(ALL, cash).chosen).toEqual(cash);
    });
});
