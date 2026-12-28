'use server';

import { AskedOrder } from './order-address';
import { isShown, readShownOrder, type ShownOrder } from './order-shown';

export async function askOrder(sent: AskedOrder): Promise<ShownOrder | null> {
    const order = AskedOrder.safeParse(sent);
    if (!order.success) {
        return null;
    }
    const answer = await readShownOrder(order.data, { isReturning: false });
    return isShown(answer) ? answer : null;
}
