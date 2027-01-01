import { randomInt } from 'node:crypto';

import { CartAnswer, CartView } from '@minomarkt/shared/shapes/cart';
import type {
    CartDetails,
    ChosenTime,
} from '@minomarkt/shared/shapes/cart-details';
import { type Dish, Menu } from '@minomarkt/shared/shapes/catalogue';
import { CheckoutCart } from '@minomarkt/shared/shapes/checkout';
import { PlacedOrder } from '@minomarkt/shared/shapes/order';
import { type PickupDay, ShopStatus } from '@minomarkt/shared/shapes/pickup';
import { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import { DishAvailability, DishUnit } from '@minomarkt/shared/values/catalogue';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import {
    PayMethod,
    PickupTimeState,
    VatClass,
    WayToPay,
} from '@minomarkt/shared/values/order';
import {
    type APIRequestContext,
    type APIResponse,
    expect,
    type PlaywrightWorkerArgs,
} from '@playwright/test';
import { z } from 'zod';

import { readSetting } from './settings.ts';

const FIRST_PHONE = 610_000_000;
const LAST_PHONE = 659_999_999;

export interface ReadyCart {
    readonly cartId: string;
    readonly pickup: ChosenTime;
    readonly totalCents: number;
    readonly way: WayToPay;
}

export interface CartWish {
    readonly chooseTime?: (
        times: readonly ChosenTime[],
    ) => ChosenTime | undefined;
    readonly details?: Pick<CartDetails, 'email' | 'phone'>;
    readonly dishAddresses?: readonly string[];
    readonly packageAddress?: string;
}

export const OWN_ADDRESS = 'verzonnen-';
export const OWN_COUPON = 'VERZONNEN';

const LIGHT_GRAMS = 500;

export function isPlain(dish: Dish): boolean {
    return (
        dish.availability === DishAvailability.Available &&
        dish.unit === DishUnit.Piece &&
        dish.vatClass === VatClass.Low &&
        dish.priceCents !== null &&
        dish.offer === null &&
        dish.preorder === null &&
        dish.stock === null &&
        dish.depositCents === 0 &&
        (dish.weightGrams ?? 0) <= LIGHT_GRAMS &&
        !dish.priceFrom &&
        !dish.hasChoices &&
        !dish.onePerOrder &&
        !dish.hiddenFromList &&
        !dish.address.startsWith(OWN_ADDRESS)
    );
}

function inventPhone(): string {
    return `0${randomInt(FIRST_PHONE, LAST_PHONE)}`;
}

let plain: Promise<Dish | undefined> | null = null;

export class Store {
    public constructor(private readonly request: APIRequestContext) {}

    public close(): Promise<void> {
        return this.request.dispose();
    }

    public async status(): Promise<ShopStatus> {
        const answer = await this.request.get('/store/shop/status');
        return ShopStatus.parse(await answer.json());
    }

    public async settings(): Promise<SiteSettings> {
        const answer = await this.request.get('/store/shop/settings');
        return SiteSettings.parse(await answer.json());
    }

    public async cart(cartId: string): Promise<CartView> {
        const answer = await this.request.get(`/store/shop/cart/${cartId}`);
        return CartView.parse(await answer.json());
    }

    public async pickupDays(cartId: string): Promise<readonly PickupDay[]> {
        const answer = await this.request.get(
            `/store/shop/cart/${cartId}/checkout`,
        );
        return CheckoutCart.parse(await answer.json()).pickup?.days ?? [];
    }

    public async freeTimes(cartId: string): Promise<readonly ChosenTime[]> {
        return (await this.pickupDays(cartId)).flatMap(({ day, times }) =>
            times
                .filter(({ state }) => state === PickupTimeState.Free)
                .map(({ end, start }) => ({ day, end, start })),
        );
    }

    public async menu(locale: Locale = DEFAULT_LOCALE): Promise<Menu> {
        const answer = await this.request.get('/store/shop/menu', {
            params: { locale },
        });
        return Menu.parse(await answer.json());
    }

    public async fillCart(
        way: WayToPay = WayToPay.Cash,
        {
            chooseTime = (times) => times[randomInt(times.length)],
            details = {},
            dishAddresses,
            packageAddress,
        }: CartWish = {},
    ): Promise<ReadyCart> {
        const { cartId } = await this.send('', CartAnswer);
        for (const address of dishAddresses ??
            (packageAddress === undefined ? [undefined] : [])) {
            await this.send(`/${cartId}/dishes`, z.unknown(), {
                choices: [],
                dishId: await this.findDish(address),
                pieces: 1,
            });
        }
        if (packageAddress !== undefined) {
            await this.send(
                `/${cartId}/packages`,
                z.unknown(),
                await this.findPackage(packageAddress),
            );
        }
        const { otherDays } = await this.status();
        const pickup = chooseTime(
            (await this.freeTimes(cartId)).filter((time) =>
                otherDays.every(({ day }) => day !== time.day),
            ),
        );
        if (pickup === undefined) {
            throw new Error('The shop has no free ordinary time.');
        }
        const { amounts } = await this.send(`/${cartId}/details`, CartView, {
            details: {
                firstName: 'Anna',
                phone: inventPhone(),
                pickup,
                way,
                ...details,
            },
        });
        return { cartId, pickup, totalCents: amounts.total.netCents, way };
    }

    public tryCoupon(cartId: string, code: string): Promise<APIResponse> {
        return this.post(`/${cartId}/coupon`, { code });
    }

    public tryToPlace(
        { cartId, pickup, totalCents, way }: ReadyCart,
        orderPass: string | null = null,
    ): Promise<APIResponse> {
        return this.post(`/${cartId}/place`, {
            agreedChanges: [],
            cardToken: null,
            expectedTotalCents: totalCents,
            measuring: null,
            method: way === WayToPay.Online ? PayMethod.Ideal : null,
            orderPass,
            origin: { detail: '', source: 'direct' },
            pickup,
            pickupConfirmed: true,
            way,
        });
    }

    public async order(
        way: WayToPay = WayToPay.Cash,
        wish: CartWish = {},
    ): Promise<PlacedOrder> {
        const placed = await this.tryToPlace(await this.fillCart(way, wish));
        expect(placed.ok(), `place: ${placed.status()}`).toBe(true);
        return PlacedOrder.parse(await placed.json());
    }

    private plainDish(): Promise<Dish | undefined> {
        plain ??= this.menu().then(({ dishes }) => dishes.find(isPlain));
        return plain;
    }

    private async findDish(address?: string): Promise<string> {
        const dish =
            address === undefined
                ? await this.plainDish()
                : (await this.menu()).dishes.find(
                      (one) => one.address === address,
                  );
        if (dish === undefined) {
            throw new Error(
                `The menu has no ${address ?? 'dish without choices'}.`,
            );
        }
        return dish.id;
    }

    private async findPackage(address: string): Promise<object> {
        const found = (await this.menu()).packages.find(
            (one) => one.address === address,
        );
        if (found === undefined) {
            throw new Error(`The menu has no ${address}.`);
        }
        return {
            items: found.items.map(({ id }) => ({ choices: [], itemId: id })),
            packageId: found.id,
            pieces: 1,
        };
    }

    private post(path: string, data: object = {}): Promise<APIResponse> {
        return this.request.post(`/store/shop/cart${path}`, {
            data: { key: crypto.randomUUID(), ...data },
        });
    }

    private async send<Schema extends z.ZodType>(
        path: string,
        schema: Schema,
        data: object = {},
    ): Promise<z.output<Schema>> {
        const answer = await this.post(path, data);
        expect(answer.ok(), `${path}: ${answer.status()}`).toBe(true);
        return schema.parse(await answer.json());
    }
}

export async function openStore(
    playwright: PlaywrightWorkerArgs['playwright'],
    address = readSetting('MEDUSA_URL'),
): Promise<Store> {
    return new Store(
        await playwright.request.newContext({
            baseURL: address,
            extraHTTPHeaders: {
                'x-publishable-api-key': readSetting('MEDUSA_PUBLISHABLE_KEY'),
                'x-site-key': readSetting('SITE_KEY'),
                'x-visitor-ip': `10.0.${randomInt(256)}.${randomInt(256)}`,
            },
        }),
    );
}
