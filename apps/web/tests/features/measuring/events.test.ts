import { ProblemCode } from '@minomarkt/shared/problems';
import { BrowserEvent } from '@minomarkt/shared/shapes/measuring';
import {
    BrowserEventName,
    DeliveryPlace,
    FilterName,
    ListName,
    PaymentType,
    RejectReason,
} from '@minomarkt/shared/values/measuring';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import { FormKind } from '@minomarkt/shared/values/requests';
import { choiceCookie } from '@minomarkt/web/tests/cookies';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as events from '~/features/measuring/events';
import {
    cartLineItem,
    cartPackageItem,
    dishItem,
} from '~/features/measuring/items';

const { measure } = vi.hoisted(() => ({ measure: vi.fn() }));

vi.mock('~/lib/measure', () => ({ measure }));

const SITE = 'https://shop.example.test';
const line = {
    googleId: '101',
    id: 'line_1',
    name: 'Pizza Margherita',
    pieceCents: 1050,
    pieces: 2,
};
const ordered = {
    googleId: '7',
    name: 'Samen eten',
    pieces: 2,
    totalCents: 5000,
};
const cart = {
    lines: [line],
    packages: [ordered],
    amounts: {
        lines: [
            { lineId: 'line_1', netCents: 1985 },
            { lineId: 'line_1', netCents: 30 },
        ],
        total: { netCents: 6900 },
    },
};
const emptyCart = {
    lines: [],
    packages: [],
    amounts: { lines: [], total: { netCents: 0 } },
};
const dish = {
    googleId: '101',
    name: 'Pizza Margherita',
    offer: null,
    priceCents: 1050,
    requiredCents: 0,
};
const measuredDish = {
    googleId: '101',
    name: 'Pizza Margherita',
    priceCents: 1050,
    quantity: 1,
};
const measuredPackage = {
    googleId: 'bundle_7',
    name: 'Samen eten',
    priceCents: 2500,
    quantity: 1,
};
const measuredCart = {
    valueCents: 6900,
    items: [
        { ...measuredDish, priceCents: 1008 },
        { ...measuredDish, priceCents: 1007 },
        { ...measuredPackage, priceCents: 2443 },
        { ...measuredPackage, priceCents: 2442 },
    ],
};

function visit(path: string, cookie = ''): void {
    vi.stubGlobal('document', { cookie });
    vi.stubGlobal('window', { location: { href: `${SITE}${path}` } });
}

function sent(): unknown[] {
    return measure.mock.calls.map(([event]) => BrowserEvent.parse(event));
}

beforeEach(() => {
    visit('/menu/');
});

afterEach(() => {
    measure.mockClear();
    events.startCheckoutAgain();
    vi.unstubAllGlobals();
});

describe('dishes and packages', () => {
    it('takes the price of an offer', () => {
        const offer = { priceCents: 900, wasCents: 1050, endsAt: null };
        expect(dishItem({ ...dish, offer })).toEqual({
            ...measuredDish,
            priceCents: 900,
        });
    });

    it('makes a package one item with its own number', () => {
        expect(cartPackageItem(ordered, 1)).toEqual({
            googleId: 'bundle_7',
            name: 'Samen eten',
            priceCents: 2500,
            quantity: 1,
        });
    });
});

describe('the events of the cart', () => {
    it('sends what was added', () => {
        events.measureAddToCart([
            cartLineItem(line, 1),
            cartPackageItem(ordered, 1),
        ]);
        expect(sent()).toEqual([
            {
                name: BrowserEventName.AddToCart,
                valueCents: 3550,
                items: [
                    measuredDish,
                    {
                        googleId: 'bundle_7',
                        name: 'Samen eten',
                        priceCents: 2500,
                        quantity: 1,
                    },
                ],
            },
        ]);
    });

    it('sends what was removed', () => {
        events.measureRemoveFromCart([cartLineItem(line)]);
        expect(sent()).toEqual([
            {
                name: BrowserEventName.RemoveFromCart,
                valueCents: 2100,
                items: [{ ...measuredDish, quantity: 2 }],
            },
        ]);
    });

    it('sends nothing when no number changed', () => {
        events.measureAddToCart([cartLineItem(line, 0)]);
        events.measureRemoveFromCart([]);
        expect(sent()).toEqual([]);
    });

    it('sends the whole cart', () => {
        events.measureViewCart(cart);
        expect(sent()).toEqual([
            { name: BrowserEventName.ViewCart, ...measuredCart },
        ]);
    });

    it('sends nothing about an empty cart', () => {
        events.measureViewCart(emptyCart);
        events.measureBeginCheckout(emptyCart);
        events.measureAddPaymentInfo(emptyCart, { way: WayToPay.Cash });
        expect(sent()).toEqual([]);
    });

    it('sends the answer to a coupon without its code', () => {
        events.measureCouponApplied();
        events.measureCouponRejected();
        expect(sent()).toEqual([
            { name: BrowserEventName.CouponApplied },
            { name: BrowserEventName.CouponRejected },
        ]);
    });
});

describe('the events of the checkout', () => {
    it('begins once per visit to the page', () => {
        events.measureBeginCheckout(cart);
        events.measureBeginCheckout(cart);
        expect(sent()).toEqual([
            { name: BrowserEventName.BeginCheckout, ...measuredCart },
        ]);
        events.startCheckoutAgain();
        events.measureBeginCheckout(cart);
        expect(sent()).toHaveLength(2);
    });

    it('sends the way of paying', () => {
        events.measureAddPaymentInfo(cart, {
            way: WayToPay.Online,
            method: PayMethod.Ideal,
        });
        expect(sent()).toEqual([
            {
                name: BrowserEventName.AddPaymentInfo,
                ...measuredCart,
                paymentType: PaymentType.Ideal,
            },
        ]);
    });

    it('sends the reason of a refusal, and a chosen time', () => {
        events.measureCheckoutRejected({ code: ProblemCode.NoTimeLeft });
        events.measureCheckoutRejected(null);
        events.measureSelectPickupSlot();
        expect(sent()).toEqual([
            {
                name: BrowserEventName.CheckoutRejected,
                reason: RejectReason.PickupSlotMissing,
            },
            {
                name: BrowserEventName.CheckoutRejected,
                reason: RejectReason.Other,
            },
            { name: BrowserEventName.SelectPickupSlot },
        ]);
    });
});

describe('the events of a dish', () => {
    it('sends one piece of what is viewed or liked', () => {
        const item = dishItem(dish, 3);
        const details = { valueCents: 1050, items: [measuredDish] };
        events.measureViewItem(item);
        events.measureAddToWishlist(item);
        events.measureRemoveFromWishlist(item);
        expect(sent()).toEqual([
            { name: BrowserEventName.ViewItem, ...details },
            { name: BrowserEventName.AddToWishlist, ...details },
            { name: BrowserEventName.RemoveFromWishlist, ...details },
        ]);
    });

    it('sends lists with places', () => {
        const items = [{ ...measuredDish, index: 1 }];
        const [item] = items;
        events.measureViewItemList(ListName.Wishlist, items);
        events.measureViewItemList(ListName.Wishlist, []);
        if (item) {
            events.measureSelectItem(ListName.Wishlist, item);
        }
        expect(sent()).toEqual([
            {
                name: BrowserEventName.ViewItemList,
                listName: ListName.Wishlist,
                items,
            },
            {
                name: BrowserEventName.SelectItem,
                listName: ListName.Wishlist,
                items,
            },
        ]);
    });
});

describe('the other events', () => {
    it('sends a filter with a value, not an emptied one', () => {
        events.measureFilterMenu(FilterName.ProductCategory, [
            'pizza',
            'pasta',
        ]);
        events.measureFilterMenu(FilterName.ProductCategory, []);
        events.measureFilterMenu(FilterName.BundleSearch, ['']);
        expect(sent()).toEqual([
            {
                name: BrowserEventName.FilterMenu,
                filterName: FilterName.ProductCategory,
                filterValue: 'pizza,pasta',
            },
        ]);
    });

    it('sends a form with its title, or with form', () => {
        events.measureGenerateLead({
            form: FormKind.Catering,
            title: 'Vraag het aan',
        });
        events.measureFormError({ form: FormKind.Contact, title: ' ' });
        expect(sent()).toEqual([
            {
                name: BrowserEventName.GenerateLead,
                form: FormKind.Catering,
                formName: 'Vraag het aan',
            },
            {
                name: BrowserEventName.FormError,
                form: FormKind.Contact,
                formName: 'form',
            },
        ]);
    });

    it('counts customers and no staff', () => {
        for (const isStaff of [true, false]) {
            events.measureLogin({ isStaff });
            events.measureSignUp({ isStaff });
            events.measureReviewSubmit({ isStaff });
        }
        expect(sent()).toEqual([
            { name: BrowserEventName.Login },
            { name: BrowserEventName.SignUp },
            { name: BrowserEventName.ReviewSubmit },
        ]);
    });

    it('sends the place of a link to delivery', () => {
        events.measureDeliveryClick(DeliveryPlace.OrderBar);
        expect(sent()).toEqual([
            {
                name: BrowserEventName.DeliveryClick,
                placement: DeliveryPlace.OrderBar,
            },
        ]);
    });
});

describe('when nothing may be sent', () => {
    it.each([
        ['a refusal', '/menu/', choiceCookie(['marketing'])],
        ['a private page', '/afmelden/', ''],
        ['a private part of the address', '/?code=invented', ''],
    ])('stays silent with %s', (_, path, cookie) => {
        visit(path, cookie);
        events.measureLogin({ isStaff: false });
        events.measureViewCart(cart);
        expect(measure).not.toHaveBeenCalled();
    });

    it('sends before a choice and after a yes', () => {
        events.measureCouponApplied();
        visit('/menu/', choiceCookie(['statistics']));
        events.measureCouponApplied();
        expect(measure).toHaveBeenCalledTimes(2);
    });
});
