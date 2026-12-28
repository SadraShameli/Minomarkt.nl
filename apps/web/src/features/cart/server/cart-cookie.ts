import 'server-only';

import { ActionKey, type Id } from '@minomarkt/shared/shapes/basics';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { cookies } from 'next/headers';
import * as z from 'zod';

import { isLastDay } from '~/features/cart/cart-answer';
import { COUNT_COOKIE, countMark } from '~/features/cart/count-cookie';
import { VISIT_COOKIE } from '~/features/cart/welcome/visit-cookie';
import { privateCookie } from '~/lib/private-cookie';

export interface CartOfVisitor {
    readonly id: Id;
    readonly keptUntil: number;
}

const CART_WITH_END = /^([^.]+)\.(\d+)$/;

const CART = privateCookie('__Host-mino_cart');

const TOLD = privateCookie('__Host-mino_told_coupons');
const SECONDS_OF_VISIT = 1800;

const Codes = z.array(z.string());

const VISIT = { ...CART, httpOnly: false, name: VISIT_COOKIE } as const;

const COUNT = { ...CART, httpOnly: false, name: COUNT_COOKIE } as const;

function secondsNow(): number {
    return Math.floor(Date.now() / 1000);
}

export async function readCartOfVisitor(): Promise<CartOfVisitor | null> {
    const store = await cookies();
    const [, id, end] =
        CART_WITH_END.exec(store.get(CART.name)?.value ?? '') ?? [];
    return id === undefined ? null : { id, keptUntil: Number(end) };
}

export async function readCartId(): Promise<string | null> {
    return (await readCartOfVisitor())?.id ?? null;
}

type Kept = Pick<CartView, 'keptUntil'>;

export function endOf({ keptUntil }: Kept): number {
    return Math.floor(Date.parse(keptUntil) / 1000);
}

export function endsSoon(cart: Kept): boolean {
    return isLastDay(endOf(cart));
}

export async function keepCart(id: Id, cart: CartView): Promise<number> {
    const keptUntil = endOf(cart);
    const maxAge = Math.max(0, keptUntil - secondsNow());
    const store = await cookies();
    store.set({ ...CART, maxAge, value: `${id}.${keptUntil}` });
    store.set({ ...COUNT, maxAge, value: countMark(cart) });
    return keptUntil;
}

export async function forgetCart(): Promise<void> {
    const store = await cookies();
    store.set({ ...CART, maxAge: 0, value: '' });
    store.set({ ...COUNT, maxAge: 0, value: '' });
    store.set({ ...TOLD, maxAge: 0, value: '' });
}

export async function readVisit(): Promise<ActionKey | null> {
    const store = await cookies();
    return ActionKey.safeParse(store.get(VISIT.name)?.value).data ?? null;
}

export async function forgetVisit(): Promise<void> {
    const store = await cookies();
    store.set({ ...VISIT, maxAge: 0, value: '' });
}

export async function keepToldCoupons(codes: readonly string[]): Promise<void> {
    const store = await cookies();
    store.set({
        ...TOLD,
        maxAge: SECONDS_OF_VISIT,
        value: JSON.stringify(codes),
    });
}

export async function readToldCoupons(): Promise<readonly string[]> {
    const store = await cookies();
    try {
        const codes: unknown = JSON.parse(store.get(TOLD.name)?.value ?? '[]');
        return Codes.safeParse(codes).data ?? [];
    } catch {
        return [];
    }
}
