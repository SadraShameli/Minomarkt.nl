import 'server-only';

import type {
    OwnOrders,
    OwnOrdersQuestion,
} from '@minomarkt/shared/shapes/account';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';

import { readOwnOrders } from '~/server/shop';

import { lastOrdersPage } from '~/features/account/orders/order-search';

interface ShownOrders {
    readonly own: OwnOrders;
    readonly question: OwnOrdersQuestion;
}

export async function readShownOrders(
    question: OwnOrdersQuestion,
): Promise<Refusal | ShownOrders> {
    const own = await readOwnOrders(question);
    if (isProblem(own)) {
        return own;
    }
    const page = Math.min(question.page, lastOrdersPage(own.total));
    return page === question.page
        ? { own, question }
        : readShownOrders({ ...question, page });
}
