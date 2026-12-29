import 'server-only';

import type { OwnOrdersQuestion } from '@minomarkt/shared/shapes/account';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { getTranslations } from 'next-intl/server';

import { clearLabel, emptyAdvice } from '~/features/account/list/list-words';
import { readOwnOrders, readSettings } from '~/server/shop';

import {
    kindWord,
    lastOrdersPage,
    orderChoices,
    ordersListAddress,
} from './order-search';
import { aroundCustomer } from './order-summary';
import { showOrder } from './show-order';
import type { ShownOrders } from './shown-orders';

async function readClosestPage(question: OwnOrdersQuestion) {
    const own = await readOwnOrders(question);
    if (isProblem(own)) {
        return own;
    }
    const page = Math.min(question.page, lastOrdersPage(own.total));
    if (page === question.page) {
        return { own, page };
    }
    const closest = await readOwnOrders({ ...question, page });
    return isProblem(closest) ? closest : { own: closest, page };
}

export async function readShownOrders(
    question: OwnOrdersQuestion,
): Promise<Refusal | ShownOrders> {
    const [closest, settings, common, t] = await Promise.all([
        readClosestPage(question),
        readSettings(),
        getTranslations('common'),
        getTranslations('account'),
    ]);
    if (isProblem(closest)) {
        return closest;
    }
    if (isProblem(settings)) {
        return settings;
    }
    const around = await aroundCustomer(settings);
    const {
        own: { orders, perKind, total },
        page,
    } = closest;
    const { kind, search } = question;
    const asked = { kind: kindWord(kind), word: search };
    const isFiltered = kind !== null || search !== '';

    return {
        list: {
            advice: emptyAdvice(t, asked),
            choices: orderChoices(t, perKind, question),
            clearLabel: clearLabel(common, asked),
            count: t('orders.count', { count: total }),
            hasNone: total === 0 && !isFiltered,
            isFiltered,
            page,
            pageAddresses: Array.from(
                { length: lastOrdersPage(total) },
                (_, place) =>
                    ordersListAddress({ kind, page: place + 1, search }),
            ),
            word: search,
        },
        orders: orders.map((order) => showOrder(t, order, around)),
    };
}
