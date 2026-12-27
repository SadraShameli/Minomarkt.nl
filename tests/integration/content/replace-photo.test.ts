import { Modules } from '@medusajs/framework/utils';
import { DISH_MODULE } from '@minomarkt/medusa/src/modules/dish/index';
import type { DishService } from '@minomarkt/medusa/src/modules/dish/service';
import { PACKAGES_MODULE } from '@minomarkt/medusa/src/modules/packages/index';
import type { PackagesService } from '@minomarkt/medusa/src/modules/packages/service';
import { STAFF_MODULE } from '@minomarkt/medusa/src/modules/staff/index';
import type { StaffService } from '@minomarkt/medusa/src/modules/staff/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { findPhoto } from '@minomarkt/medusa/src/workflows/content/photo-use';
import { replacePhoto } from '@minomarkt/medusa/src/workflows/content/replace-photo';
import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import { PhotoUses } from '@minomarkt/shared/shapes/photos';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import { Role } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';

const OLD: Photo = {
    address: '/api/media/file/old.webp',
    alternativeText: 'Oud',
    id: '7',
};
const NEW: Photo = {
    address: '/api/media/file/new.webp',
    alternativeText: 'Nieuw',
    focus: { x: 40, y: 60 },
    height: 600,
    id: '7',
    width: 900,
};
const OTHER = '/api/media/file/other.webp';
const USER = 'user_invented';

let shop: StartedShop;

function image(photoId: string, url: string) {
    return { metadata: { photo_id: photoId }, url };
}

function pass(photo: Photo, userId = USER): Promise<Response> {
    return shop.ask('/internal/photos', {
        body: JSON.stringify({ photo, userId }),
        headers: { 'content-type': 'application/json' },
        method: 'POST',
    });
}

async function readAddresses() {
    const { categories, packages, products, settings } = await findPhoto(
        shop.scope,
        OLD.id,
    );
    return {
        categories: categories.map(({ metadata }) => metadata?.photo_address),
        images: products.flatMap(({ images }) =>
            images
                .filter(({ metadata }) => metadata?.photo_id === OLD.id)
                .map(({ url }) => url),
        ),
        packages: packages.map(({ address }) => address),
        settings: settings.map(({ photo }) => photo.address),
        thumbnails: products
            .map(({ thumbnail }) => thumbnail ?? '')
            .toSorted(),
    };
}

function everywhere(address: string) {
    return {
        categories: [address],
        images: [address, address],
        packages: [address],
        settings: [address, address],
        thumbnails: [address, OTHER].toSorted(),
    };
}

beforeAll(async () => {
    shop = await startShop();
    const product = shop.scope.resolve(Modules.PRODUCT);
    const products = await product.createProducts([
        {
            images: [image(OLD.id, OLD.address), image('8', OTHER)],
            thumbnail: OLD.address,
            title: 'Gerecht met deze foto vooraan',
        },
        {
            images: [image('8', OTHER), image(OLD.id, OLD.address)],
            thumbnail: OTHER,
            title: 'Gerecht met deze foto erna',
        },
        { title: 'Pakket' },
    ]);
    await product.createProductCategories({
        metadata: { photo_address: OLD.address, photo_id: 7 },
        name: 'Categorie',
    });
    await shop.scope
        .resolve<DishService>(DISH_MODULE)
        .createDishDetails(products.map(({ id }) => ({ product_id: id })));
    await shop.scope
        .resolve<PackagesService>(PACKAGES_MODULE)
        .createPackageDetails({
            price_rule: PriceRule.Sum,
            product_id: products[2]?.id ?? '',
            square_photo: { address: OLD.address, photo_id: OLD.id },
        });
    await shop.scope.resolve<StaffService>(STAFF_MODULE).createStaffMembers({
        email: 'owner@example.test',
        name: 'Verzonnen Eigenaar',
        role: Role.Owner,
        user_id: USER,
    });
    const system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
    await system.changeSetting({
        change: () => ({ logo: OLD }),
        group: SettingGroup.Company,
        person: null,
    });
    await system.changeSetting({
        change: () => ({ photo: OLD }),
        group: SettingGroup.Restaurant,
        person: null,
    });
});

afterAll(async () => {
    await shop.stop();
});

describe('a photo', () => {
    it('tells where it is used', async () => {
        const answer = await shop.ask('/internal/photos?photo=7');
        const { uses } = PhotoUses.parse(await answer.json());
        expect(uses.map(({ place }) => place)).toEqual([
            'product',
            'product',
            'product',
            'category',
            'company',
            'restaurant',
        ]);
    });

    it('stays everywhere when one place cannot be written', async () => {
        const system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
        const change = system.changeSetting.bind(system);
        const spy = vi
            .spyOn(system, 'changeSetting')
            .mockImplementation((wanted) =>
                wanted.group === SettingGroup.Restaurant
                    ? Promise.reject(new Error('invented fault'))
                    : change(wanted),
            );
        const person = {
            email: 'owner@example.test',
            id: 'staff_invented',
            name: 'Verzonnen Eigenaar',
            role: Role.Owner,
            secondStepDone: true,
            telegramNumbers: [],
            userId: USER,
        };
        await expect(
            replacePhoto(shop.scope).run({ input: { person, photo: NEW } }),
        ).rejects.toThrow();
        spy.mockRestore();
        expect(await readAddresses()).toEqual(everywhere(OLD.address));
    });

    it('is replaced in every place, with its text, size and focus', async () => {
        expect((await pass(NEW)).status).toBe(200);
        expect(await readAddresses()).toEqual(everywhere(NEW.address));
        const { products, settings } = await findPhoto(shop.scope, OLD.id);
        const { address: _, id: __, ...facts } = NEW;
        for (const { images } of products) {
            expect(images.map(({ metadata }) => metadata)).toContainEqual({
                photo_id: OLD.id,
                ...facts,
            });
        }
        expect(settings.map(({ photo }) => photo)).toEqual([NEW, NEW]);
    });

    it('changes nothing the second time', async () => {
        expect(await (await pass(NEW)).json()).toEqual({ changed: 0 });
    });

    it('is not changed by somebody nobody knows', async () => {
        const answer = await pass({ ...NEW, address: OLD.address }, 'user_x');
        expect(answer.status).toBe(404);
        expect(await readAddresses()).toEqual(everywhere(NEW.address));
    });
});
