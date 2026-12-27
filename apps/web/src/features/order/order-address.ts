import type { SearchParams } from 'nuqs/server';
import * as z from 'zod/mini';

import { routes } from '~/lib/routes';

const LONGEST_KEY = 200;

export const KEY_IN_ADDRESS = 'key';

export const AskedOrder = z.object({
    key: z.nullable(
        z.string().check(z.minLength(1), z.maxLength(LONGEST_KEY)),
    ),
    number: z.string().check(z.regex(/^\d{1,12}$/)),
});
export type AskedOrder = z.infer<typeof AskedOrder>;

interface OrderPlace {
    readonly params: Promise<{ readonly number: string }>;
    readonly searchParams: Promise<SearchParams>;
}

export async function readAskedOrder({
    params,
    searchParams,
}: OrderPlace): Promise<AskedOrder | null> {
    const [{ number }, search] = await Promise.all([params, searchParams]);
    const asked = AskedOrder.safeParse({
        key: search[KEY_IN_ADDRESS] || null,
        number,
    });
    return asked.success ? asked.data : null;
}

function withKey(address: string, key: AskedOrder['key']): string {
    return key === null
        ? address
        : `${address}?${new URLSearchParams({ [KEY_IN_ADDRESS]: key })}`;
}

export function privateAddress({ key, number }: AskedOrder): string {
    return withKey(routes.checkout.orderReceived(number), key);
}

export function payPageAddress({ key, number }: AskedOrder): string {
    return withKey(routes.checkout.orderPay(number), key);
}
