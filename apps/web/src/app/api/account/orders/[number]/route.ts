import { ProblemCode } from '@minomarkt/shared/problems';

import { answerOwner } from '~/app/api/account/for-owner';
import { refuse } from '~/app/api/requests/refuse';
import { AskedOrder } from '~/features/order/order-address';
import { readShownOrder } from '~/features/order/read-order';

export async function GET(
    request: Request,
    { params }: RouteContext<'/api/account/orders/[number]'>,
): Promise<Response> {
    const { number } = await params;
    const order = AskedOrder.safeParse({ key: null, number });
    return order.success
        ? answerOwner(request, () =>
              readShownOrder(order.data, { isReturning: false }),
          )
        : refuse({ code: ProblemCode.NotFound, values: {} });
}
