import 'server-only';

import { NextResponse } from 'next/server';

import { environment } from '~/environment';

import {
    accountAddress,
    AccountSection,
    orderAddress,
    PASSWORD_ADDRESS,
} from './sections';

const AGAIN_ADDRESS = '/account/opnieuw/';
const AGAIN_ACTION = 'mino_reorder';
const ORDER_NUMBER = /^\d{1,12}$/;

const PRIVATE_HEADERS = {
    'cache-control': 'no-store',
    'referrer-policy': 'no-referrer',
} as const;

function sendTo(address: string, parameters = ''): NextResponse {
    const target = new URL(address, environment.SITE_ADDRESS);
    target.search = parameters;
    return NextResponse.redirect(target, {
        headers: PRIVATE_HEADERS,
        status: 308,
    });
}

function answerMissing(): NextResponse {
    return new NextResponse(null, { headers: PRIVATE_HEADERS, status: 404 });
}

export function sendToSection(section: AccountSection): NextResponse {
    return sendTo(accountAddress(section));
}

export function sendToPassword(parameters: URLSearchParams): NextResponse {
    return sendTo(PASSWORD_ADDRESS, parameters.toString());
}

export function sendToOrder(number: string): NextResponse {
    return ORDER_NUMBER.test(number)
        ? sendTo(orderAddress(number))
        : sendToSection(AccountSection.Orders);
}

export function sendToOrderAgain(asked: URLSearchParams): NextResponse {
    const order = asked.get('order_id') ?? '';
    const key = asked.get('key') ?? '';
    return asked.get('action') === AGAIN_ACTION &&
        ORDER_NUMBER.test(order) &&
        key !== ''
        ? sendTo(AGAIN_ADDRESS, new URLSearchParams({ key, order }).toString())
        : answerMissing();
}
