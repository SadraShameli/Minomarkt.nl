import { amountText } from '@minomarkt/shared/amounts';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { Locale } from '@minomarkt/shared/values/locale';
import { shopWordsIn } from '@minomarkt/web/tests/shop-words-in';
import { describe, expect, it, vi } from 'vitest';

import type { CartEvent } from '~/features/cart/cart-wishes';
import {
    lostCoupons,
    type MessageFacts,
    messagesOf,
} from '~/features/cart/messages-of';

import { EXAMPLE_CART } from '../checkout/example-cart';
import { sampleLine, samplePackage } from './sample-cart';

vi.mock('~/features/cart/server/cart-actions', () => ({}));
vi.mock('~/features/menu', () => ({
    DishPhoto: () => null,
    PHOTO_SIZES: {},
}));

const undo = vi.fn();
const FACTS: MessageFacts = {
    isCartPage: false,
    undo,
    welcomeAmount: '10%',
    words: shopWordsIn(Locale.Dutch),
};

const COUPON = {
    code: 'ZOMER10',
    pieces: null,
    savingCents: 100,
    welcome: false,
};
const WELCOME = { ...COUPON, code: 'WELKOM', welcome: true };

function cart(changes: Partial<CartView> = {}): CartView {
    return { ...EXAMPLE_CART, ...changes };
}

function event(
    wish: CartEvent['wish'],
    after: CartView,
    before: CartView = cart(),
): CartEvent {
    return { after, before, problem: null, wish };
}

function textsOf(happened: CartEvent, facts = FACTS): string[] {
    const { confirmations, standing } = messagesOf(happened, facts);
    return [...confirmations, ...standing].map(({ text }) => text);
}

const ORDER = { choices: [], dishId: 'kapsalon' };

describe('messages of the cart', () => {
    it.each([
        [1, 'Kapsalon toegevoegd aan winkelmandje'],
        [2, '2× Kapsalon toegevoegd aan winkelmandje'],
    ])('tells that %i dishes were added', (pieces, text) => {
        const added = event(
            { kind: 'add_dish', order: { ...ORDER, pieces } },
            cart({ lines: [sampleLine('one', { pieces: 5 })] }),
        );
        const [message] = messagesOf(added, FACTS).confirmations;
        expect(message?.text).toBe(text);
        expect(message?.link?.address).toBe('/winkelmandje/');
        expect(
            messagesOf(added, { ...FACTS, isCartPage: true }).confirmations[0]
                ?.link,
        ).toBeUndefined();
    });

    it('offers to undo a removal', () => {
        const [message] = messagesOf(
            event(
                { kind: 'remove_package', packageKey: 'copy' },
                cart({
                    removed: [
                        { key: 'old', name: 'Wrap', position: 0 },
                        { key: 'copy', name: 'Samen', position: 1 },
                    ],
                }),
                cart({
                    packages: [samplePackage('copy', ['one'])],
                    removed: [{ key: 'old', name: 'Wrap', position: 0 }],
                }),
            ),
            FACTS,
        ).confirmations;
        expect(message?.text).toBe('Samen verwijderd uit winkelmandje');
        message?.undo?.run();
        expect(undo).toHaveBeenCalledWith('copy');
    });

    it('tells what came back, except on the cart page', () => {
        const back = event(
            { kind: 'restore', removedKey: 'one' },
            cart({ lines: [sampleLine('new')] }),
            cart({
                removed: [{ key: 'one', name: 'Kapsalon', position: 0 }],
            }),
        );
        expect(textsOf(back)).toEqual(['Kapsalon toegevoegd aan winkelmandje']);
        expect(textsOf(back, { ...FACTS, isCartPage: true })).toEqual([]);
    });

    it('writes a code as it was typed', () => {
        expect(
            textsOf(
                event(
                    { code: 'Zomer10', kind: 'add_coupon' },
                    cart({ coupons: [COUPON] }),
                ),
            ),
        ).toEqual(['Kortingscode "Zomer10" is toegepast.']);
        expect(
            textsOf(
                event(
                    { code: 'ZOMER10', kind: 'remove_coupon' },
                    cart(),
                    cart({ coupons: [COUPON] }),
                ),
            ),
        ).toEqual(['Kortingscode "ZOMER10" is verwijderd.']);
    });

    it('tells once that the welcome offer was applied', () => {
        const after = cart({
            coupons: [WELCOME],
            welcome: { applied: true, remembered: true },
        });
        const text = 'Je welkomstkorting van 10% is toegepast.';
        expect(
            textsOf(event({ code: 'welkom', kind: 'add_coupon' }, after)),
        ).toEqual([text]);
        expect(textsOf(event({ kind: 'remember_welcome' }, after))).toEqual([
            text,
        ]);
        expect(
            textsOf(event({ kind: 'remember_welcome' }, after, after)),
        ).toEqual([]);
    });

    it.each([
        [
            WELCOME,
            `Je welkomstkorting geldt vanaf ${amountText(1500)}. Kom je daar weer boven, dan krijg je de korting vanzelf terug.`,
        ],
        [
            COUPON,
            `Kortingscode "ZOMER10" geldt vanaf ${amountText(1500)} en is uit je bestelling gehaald.`,
        ],
    ])('explains a coupon that fell away', (coupon, text) => {
        const { code } = coupon;
        const after = cart({
            changes: [
                {
                    name: code,
                    problem: {
                        code: 'coupon_minimum',
                        values: { amountCents: 1500, code },
                    },
                    subject: 'coupon',
                },
            ],
        });
        const wish = {
            change: { lineId: 'one', pieces: 1 },
            kind: 'change_line',
        } as const;
        const { standing } = messagesOf(
            event(wish, after, cart({ coupons: [coupon] })),
            FACTS,
        );
        expect(standing).toEqual([{ kind: 'info', stays: true, text }]);
        expect(textsOf(event(wish, after, cart()))).toEqual([]);
    });

    it('explains the welcome offer that the typed details took away', () => {
        const after = cart({
            changes: [
                {
                    name: WELCOME.code,
                    problem: {
                        code: 'coupon_used',
                        values: { code: WELCOME.code },
                    },
                    subject: 'coupon',
                },
            ],
        });
        const before = cart({ coupons: [WELCOME] });
        expect(
            lostCoupons({ after, before }, FACTS.words).map(({ text }) => text),
        ).toEqual([
            'De welkomstkorting geldt alleen voor je eerste online bestelling. We hebben de code verwijderd; controleer het nieuwe totaal en bestel opnieuw.',
        ]);
        expect(lostCoupons({ after, before: after }, FACTS.words)).toEqual([]);
    });

    it.each([
        [80, 'Je Mino Punten-korting is toegepast.'],
        [0, 'Je Mino Punten-korting is verwijderd.'],
    ])('tells about %i points', (points, text) => {
        expect(textsOf(event({ kind: 'set_points', points }, cart()))).toEqual([
            text,
        ]);
    });

    it('tells what a code that stands alone took out', () => {
        const problem = {
            code: 'coupon_stands_alone',
            values: { code: 'ALLEEN' },
        } as const;
        const after = cart({
            changes: ['ZOMER10', 'points'].map((name) => ({
                name,
                problem,
                subject: 'coupon' as const,
            })),
            coupons: [{ ...COUPON, code: 'ALLEEN' }],
        });
        expect(
            textsOf(
                event(
                    { code: 'ALLEEN', kind: 'add_coupon' },
                    after,
                    cart({ coupons: [COUPON] }),
                ),
            ),
        ).toEqual([
            'Kortingscode "ALLEEN" is toegepast.',
            'Kortingscode "ZOMER10" is uit je winkelmandje gehaald: kortingscode "ALLEEN" werkt niet samen met een andere kortingscode.',
            'Je Mino Punten-korting is verwijderd: kortingscode "ALLEEN" werkt niet samen met Mino Punten.',
        ]);
        expect(
            textsOf({
                ...event({ kind: 'set_points', points: 80 }, cart()),
                problem,
            }),
        ).toEqual([
            'Je Mino Punten kunnen op dit moment niet worden ingewisseld.',
        ]);
    });

    it('says nothing about a changed amount', () => {
        expect(
            textsOf(
                event(
                    {
                        change: { lineId: 'one', pieces: 3 },
                        kind: 'change_line',
                    },
                    cart(),
                ),
            ),
        ).toEqual([]);
    });

    it('explains a refusal, except where the field does', () => {
        const problem = {
            code: 'too_heavy',
            values: { maximumKg: 50 },
        } as const;
        const wish = {
            kind: 'add_dish',
            order: { ...ORDER, pieces: 1 },
        } as const;
        expect(messagesOf({ ...event(wish, cart()), problem }, FACTS)).toEqual({
            confirmations: [],
            standing: [
                { kind: 'error', text: 'Maximaal 50 kg per bestelling.' },
            ],
        });
        expect(
            textsOf({
                ...event({ code: 'X', kind: 'add_coupon' }, cart()),
                problem: { code: 'coupon_unknown', values: { code: 'X' } },
            }),
        ).toEqual([]);
    });

    it('says what the shop told about an order again', () => {
        const again: CartEvent = {
            after: cart(),
            before: cart(),
            problem: null,
            told: {
                added: [],
                messages: [{ kind: 'info', text: 'Soep is er niet meer.' }],
            },
            wish: {
                fromLink: false,
                key: 'key',
                kind: 'order_again',
                order: { key: null, number: '1042' },
            },
        };
        expect(messagesOf(again, FACTS)).toEqual({
            confirmations: [],
            standing: [
                { kind: 'info', stays: true, text: 'Soep is er niet meer.' },
            ],
        });
    });
});
