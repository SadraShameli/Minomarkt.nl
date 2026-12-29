import { answerPerson } from '~/app/api/account/for-owner';
import { NEVER_KEPT } from '~/app/api/requests/refuse';
import { AskedOrder } from '~/features/order/order-address';
import { readShownOrder } from '~/features/order/read-order';
import { ORDER_KEY } from '~/lib/page-person';

const WRONG_QUESTION = 400;

export async function GET(
    { headers }: Request,
    { params }: RouteContext<'/api/orders/[number]'>,
): Promise<Response> {
    const { number } = await params;
    const order = AskedOrder.safeParse({
        key: headers.get(ORDER_KEY),
        number,
    });
    return order.success
        ? answerPerson(await readShownOrder(order.data, { isReturning: false }))
        : new Response(null, { headers: NEVER_KEPT, status: WRONG_QUESTION });
}
