import type { Page } from '@playwright/test';

import type { Dish, Package } from '../shop/catalogue.ts';
import type { OrderWindow } from './order-window.ts';
import type { Storefront } from './storefront.ts';

import { type Catalogue, dearChoices } from '../shop/catalogue.ts';
import { type SavedCart, savedCart } from '../shop/orders.ts';

const SESSION_COOKIE = /^wp_woocommerce_session_/;

const NO_CART: SavedCart = { count: 0, total: 0 };

export interface Bought {
    each: number;
    name: string;
    quantity: number;
    total: number;
}

function bought(name: string, each: number, quantity = 1): Bought {
    return { each, name, quantity, total: each * quantity };
}

export class Shopping {
    public constructor(
        private readonly page: Page,
        private readonly catalogue: Catalogue,
        private readonly storefront: Storefront,
        private readonly orderWindow: OrderWindow,
    ) {}

    public async plainDish(dish = this.catalogue.plainDish): Promise<Bought> {
        await this.storefront.open(dish.url);
        await this.storefront.order(dish.id);

        return bought(dish.name, dish.price);
    }

    public async dishInWindow(dish: Dish, quantity = 1): Promise<Bought> {
        await this.orderWindow.isReady();
        await this.orderWindow.choose(dearChoices(dish));
        const each = dish.price + (await this.orderWindow.costOf(dish));
        await this.orderWindow.increase(quantity - 1);
        await this.orderWindow.shows(each * quantity);
        await this.orderWindow.order();

        return bought(dish.name, each, quantity);
    }

    public async choiceDish(quantity = 1): Promise<Bought> {
        const dish = this.catalogue.choiceDish;
        await this.storefront.open(dish.url);
        await this.storefront.order(dish.id);

        return this.dishInWindow(dish, quantity);
    }

    public async plainPackage(): Promise<Bought> {
        const box = this.catalogue.plainPackage;
        await this.storefront.open(box.url);
        await this.storefront.order(box.id);

        return bought(box.title, box.price);
    }

    public async choicePackage(quantity = 1): Promise<Bought> {
        const box = this.catalogue.choicePackage;
        await this.storefront.open(box.url);
        await this.storefront.order(box.id);

        return this.packageInWindow(box, quantity);
    }

    public async packageInWindow(box: Package, quantity = 1): Promise<Bought> {
        const { orderWindow } = this;
        await orderWindow.isReady();
        await orderWindow.increase(quantity - 1);
        let each = box.price;
        for (const [position, index] of box.steps.entries()) {
            const item = box.items[index];
            if (!item) {
                throw new Error(`"${box.title}" has no dish ${index}.`);
            }
            const dish = this.catalogue.dish(item.dishId);
            const step = orderWindow.stepAt(position);
            await orderWindow.choose(dearChoices(dish), step);
            each += (await orderWindow.costOf(dish, step)) * item.quantity;
            await orderWindow.shows(each * quantity);
            if (position < box.steps.length - 1) {
                await orderWindow.next(position + 1);
            }
        }
        await orderWindow.order();

        return bought(box.title, each, quantity);
    }

    public async savedCart(): Promise<SavedCart> {
        const cookies = await this.page.context().cookies();
        const session = cookies.find(({ name }) => SESSION_COOKIE.test(name));
        const [visitor] = decodeURIComponent(session?.value ?? '').split('|');

        return visitor ? savedCart(visitor) : NO_CART;
    }
}
