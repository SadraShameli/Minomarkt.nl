import 'server-only';

import { ProblemCode } from '@minomarkt/shared/problems';
import type {
    Account,
    OwnOrders,
    OwnOrdersQuestion,
    OwnPoints,
    PointsQuestion,
} from '@minomarkt/shared/shapes/account';
import type { MedusaCustomer } from '@minomarkt/shared/shapes/addresses';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { cache } from 'react';

import { lastOrdersPage } from '~/features/account/orders/order-search';
import { lastPage } from '~/features/account/points/points-list';
import { readSession } from '~/server/session';
import {
    readAccount,
    readAddresses,
    readCustomer,
    readOwnAllergens,
    readOwnOrders,
    readOwnPoints,
    readSavedDishes,
} from '~/server/shop';

export const OTHER_OWNER: Refusal = {
    code: ProblemCode.ChangedMeanwhile,
    values: { at: null, person: null, start: null, state: null },
};

export const readOwnAccount = cache(() => readAccount());

export async function readAccountOf(owner: Id): Promise<Account | Refusal> {
    const account = await readAccount();
    return isProblem(account) || account.customerId === owner
        ? account
        : OTHER_OWNER;
}

export async function whenSignedIn<Own>(
    read: () => Promise<Own>,
): Promise<Own | Refusal> {
    return (await readSession()) === null
        ? { code: ProblemCode.NotAllowed, values: {} }
        : read();
}

export const readOwnCustomer = cache(() => whenSignedIn(readCustomer));

export async function readCustomerOf(
    owner: Id,
): Promise<MedusaCustomer | Refusal> {
    const own = await readOwnCustomer();
    if (isProblem(own)) {
        return own;
    }
    return own.customer.id === owner ? own.customer : OTHER_OWNER;
}

export async function refusalForOther(
    owner: Id | null,
): Promise<Refusal | null> {
    const own = owner === null ? null : await readCustomerOf(owner);
    return own !== null &&
        isProblem(own) &&
        own.code !== ProblemCode.NotAllowed
        ? own
        : null;
}

export const readAllergensOnce = cache(() => readOwnAllergens());

export function startOwnLists() {
    return {
        addresses: whenSignedIn(readAddresses),
        saved: whenSignedIn(readSavedDishes),
    };
}

export type OwnLists = ReturnType<typeof startOwnLists>;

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

interface ShownPoints {
    readonly own: OwnPoints;
    readonly question: PointsQuestion;
}

export async function readShownPoints(
    question: PointsQuestion,
): Promise<Refusal | ShownPoints> {
    const own = await readOwnPoints(question);
    if (isProblem(own)) {
        return own;
    }
    const page = Math.min(question.page, lastPage(own.total));
    return page === question.page
        ? { own, question }
        : readShownPoints({ ...question, page });
}
