import type { Page } from '@playwright/test';
import { z } from 'zod';

import type { CatalogueMaker } from '../fixtures/catalogue-maker.ts';
import { expect, test as base } from '../fixtures/shop.ts';
import { forgetSharedLimits } from '../requests/requests.ts';

export const ONE_PROJECT = 'computer chromium';
export const LONGEST_FOLLOWING_MS = 75_000;
const LOOK_AGAIN_MS = 3000;

const Saved = z.object({ productId: z.string() });
const Read = z.object({ version: z.string().nullable() });

interface NewDish {
    readonly shortText?: string;
    readonly name: string;
}

export interface OwnDish {
    readonly address: string;
    readonly id: string;
    readonly name: string;
}

class OwnDishes {
    private category: Promise<{ readonly id: string }> | null = null;
    private readonly made: string[] = [];

    public constructor(
        private readonly owner: Page,
        private readonly maker: CatalogueMaker,
    ) {}

    public async make({ name, shortText = '' }: NewDish): Promise<OwnDish> {
        const address = `verzonnen-${crypto.randomUUID()}`;
        await forgetSharedLimits();
        const answer = await this.owner.request.post('/admin/shop/dishes', {
            data: {
                category_ids: [await this.categoryId()],
                handle: address,
                price_cents: 777,
                subtitle: shortText,
                title: name,
                vat_class: 'low',
            },
        });
        expect(answer.status(), await answer.text()).toBe(200);
        const { productId: id } = Saved.parse(await answer.json());
        this.made.push(id);
        await this.change(id, { status: 'published' });
        return { address, id, name };
    }

    public async change(id: string, change: object): Promise<void> {
        const path = `/admin/shop/dishes/${id}`;
        const read = await this.owner.request.get(path);
        const { version } = Read.parse(await read.json());
        const answer = await this.owner.request.post(path, {
            data: { change, version },
        });
        expect(answer.status(), await answer.text()).toBe(200);
    }

    public async switchOff(id: string): Promise<void> {
        const answer = await this.owner.request.post(
            '/admin/shop/availability',
            { data: { id, seen: 'on', wanted: 'off' } },
        );
        expect(answer.status(), await answer.text()).toBe(200);
    }

    public async remove(id: string): Promise<void> {
        const answer = await this.owner.request.delete(`/admin/products/${id}`);
        expect(answer.ok()).toBe(true);
        this.made.splice(this.made.indexOf(id), 1);
    }

    public async removeMade(): Promise<void> {
        for (const id of this.made.slice()) {
            await this.remove(id);
        }
    }

    private async categoryId(): Promise<string> {
        this.category ??= this.maker.hiddenCategory();
        return (await this.category).id;
    }
}

export const test = base.extend<{ ownDishes: OwnDishes }>({
    ownDishes: async ({ make, ownerPage }, use) => {
        const ownDishes = new OwnDishes(ownerPage, make);
        await use(ownDishes);
        await ownDishes.removeMade();
    },
});

export function foundCard(page: Page, name: string) {
    return page
        .getByRole('main')
        .getByRole('heading', { exact: true, level: 3, name });
}

export async function untilSearchShows(
    page: Page,
    word: string,
    look: () => Promise<void>,
    timeout = LONGEST_FOLLOWING_MS,
): Promise<void> {
    await expect(async () => {
        await page.goto(`/zoeken/?zoek=${encodeURIComponent(word)}`);
        await look();
    }).toPass({ intervals: [LOOK_AGAIN_MS], timeout });
}

export { expect } from '../fixtures/shop.ts';
