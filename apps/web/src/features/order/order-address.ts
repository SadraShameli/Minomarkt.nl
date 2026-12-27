import * as z from 'zod';

const PRIVATE_PAGE = '/afrekenen/order-received/';
const PAY_PAGE = '/afrekenen/order-pay/';
const LONGEST_KEY = 200;

export const KEY_IN_ADDRESS = 'key';

export const AskedOrder = z.object({
    key: z.string().min(1).max(LONGEST_KEY).nullable(),
    number: z.string().regex(/^\d{1,12}$/),
});
export type AskedOrder = z.infer<typeof AskedOrder>;

export interface OrderPlace {
    readonly params: Promise<{ readonly number: string }>;
    readonly searchParams: Promise<
        Readonly<Record<string, string | string[] | undefined>>
    >;
}

export async function readAskedOrder({
    params,
    searchParams,
}: OrderPlace): Promise<AskedOrder | null> {
    const [{ number }, { [KEY_IN_ADDRESS]: key }] = await Promise.all([
        params,
        searchParams,
    ]);
    const asked = AskedOrder.safeParse({ key: key || null, number });
    return asked.success ? asked.data : null;
}

function addressOn(page: string, { key, number }: AskedOrder): string {
    const address = `${page}${number}/`;
    return key === null
        ? address
        : `${address}?${new URLSearchParams({ [KEY_IN_ADDRESS]: key })}`;
}

export function privateAddress(order: AskedOrder): string {
    return addressOn(PRIVATE_PAGE, order);
}

export function payPageAddress(order: AskedOrder): string {
    return addressOn(PAY_PAGE, order);
}
