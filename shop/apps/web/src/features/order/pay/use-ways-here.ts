'use client';

import { PayMethod } from '@minomarkt/shared/values/order';
import { useSyncExternalStore } from 'react';

import {
    type ChosenWay,
    optionOf,
    payOptions,
    wayOf,
    type WaysThatAreOn,
} from './ways-to-pay';

declare global {
    interface Window {
        ApplePaySession?: { readonly canMakePayments: () => boolean };
    }
}

interface WaysHere {
    readonly chosen: ChosenWay | null;
    readonly ways: WaysThatAreOn;
}

const neverChanges = () => () => undefined;

function canUseApplePay(): boolean {
    return window.ApplePaySession?.canMakePayments() ?? false;
}

export function useWaysHere(
    { payMethods, waysToPay }: WaysThatAreOn,
    wished: ChosenWay | null,
): WaysHere {
    const hasApplePay = useSyncExternalStore(
        neverChanges,
        canUseApplePay,
        () => false,
    );
    const ways = {
        payMethods: payMethods.filter(
            (method) => method !== PayMethod.ApplePay || hasApplePay,
        ),
        waysToPay,
    };
    const options = payOptions(ways);
    if (wished !== null && options.includes(optionOf(wished))) {
        return { chosen: wished, ways };
    }
    const [first] = options;
    return { chosen: first === undefined ? null : wayOf(first), ways };
}
