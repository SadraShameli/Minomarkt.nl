import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { describe, expect, it } from 'vitest';

import type { ShopContext } from '~/telegram/context';
import {
    listButtonOn,
    listPlaceOn,
    readPlace,
    subjectIn,
    toList,
    toOrder,
} from '~/telegram/list-place';
import { orderButton } from '~/telegram/order-list';

const ULID = '0'.repeat(26);

describe('the way back to a list', () => {
    it.each([
        ['1042', { code: ScreenCode.Open, page: 3, subject: 'now' }],
        [
            '123456789',
            { code: ScreenCode.Search, page: 2, subject: '~abcdefghijkl' },
        ],
        [`cus_${ULID}`, { code: ScreenCode.Customer, page: 1, subject: '' }],
        [
            '123456789',
            {
                code: ScreenCode.CustomerOrders,
                page: 9999,
                subject: `order_${ULID}`,
            },
        ],
    ])('%s remembers its list, filter and page', (id, place) => {
        const subject = subjectIn(id, place);
        expect(readPlace({ page: place.page, subject })).toEqual({ id, place });
        expect(
            orderButton({ number: id, state: 'received' }, place),
        ).toHaveProperty('data');
    });

    it('is absent without a list', () => {
        expect(readPlace({ page: 1, subject: '1042' })).toEqual({
            id: '1042',
            place: null,
        });
    });

    it('is taken over from the screen after a step', () => {
        const button = toList({
            code: ScreenCode.Open,
            page: 2,
            subject: 'now',
        });
        const { text } = button;
        const data = 'data' in button ? button.data : '';
        const pressed = (reply_markup: object) =>
            ({
                callbackQuery: { message: { reply_markup } },
            }) as ShopContext;
        expect(
            listButtonOn(
                pressed({
                    inline_keyboard: [[{ callback_data: data, text }]],
                }),
            ),
        ).toEqual(button);
        expect(listButtonOn(pressed({ inline_keyboard: [] }))).toBeNull();
        expect(listButtonOn({} as ShopContext)).toBeNull();
    });

    it('survives the options of an order', () => {
        const place = { code: ScreenCode.Open, page: 2, subject: 'now' };
        const back = toOrder('1042', '‹ Terug naar bestelling', place);
        const context = {
            callbackQuery: {
                message: {
                    reply_markup: {
                        inline_keyboard: [
                            [
                                {
                                    callback_data:
                                        'data' in back ? back.data : '',
                                    text: back.text,
                                },
                            ],
                        ],
                    },
                },
            },
        } as ShopContext;
        expect(listPlaceOn(context)).toEqual(place);
    });
});
