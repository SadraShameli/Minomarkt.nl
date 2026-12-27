import { createServer, type Server } from 'node:http';

import { Modules, ProductStatus } from '@medusajs/framework/utils';
import { choiceGroups } from '@minomarkt/infra/start-data/data/choices';
import { coupons } from '@minomarkt/infra/start-data/data/coupons';
import { dishes, offers } from '@minomarkt/infra/start-data/data/dishes';
import { packages } from '@minomarkt/infra/start-data/data/packages';
import { photos } from '@minomarkt/infra/start-data/data/photos';
import { settings } from '@minomarkt/infra/start-data/data/settings';
import { terms } from '@minomarkt/infra/start-data/data/terms';
import { COUPONS_MODULE } from '@minomarkt/medusa/src/modules/coupons/index';
import type { CouponsService } from '@minomarkt/medusa/src/modules/coupons/service';
import { PACKAGES_MODULE } from '@minomarkt/medusa/src/modules/packages/index';
import type { PackagesService } from '@minomarkt/medusa/src/modules/packages/service';
import { PEOPLE_MODULE } from '@minomarkt/medusa/src/modules/people/index';
import type { PeopleService } from '@minomarkt/medusa/src/modules/people/service';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import { STAFF_MODULE } from '@minomarkt/medusa/src/modules/staff/index';
import type { StaffService } from '@minomarkt/medusa/src/modules/staff/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import loadCatalogue from '@minomarkt/medusa/src/start-data/020-catalogue';
import loadCustomers from '@minomarkt/medusa/src/start-data/030-customers';
import loadStaff from '@minomarkt/medusa/src/start-data/040-staff';
import loadSettings from '@minomarkt/medusa/src/start-data/045-settings';
import loadTerms from '@minomarkt/medusa/src/start-data/110-terms';
import loadChoices from '@minomarkt/medusa/src/start-data/120-choices';
import loadPackages from '@minomarkt/medusa/src/start-data/130-packages';
import loadDishDetails from '@minomarkt/medusa/src/start-data/140-dish-details';
import loadCoupons from '@minomarkt/medusa/src/start-data/145-coupons';
import { readCouponRows } from '@minomarkt/medusa/src/workflows/customers/read/coupon-rows';
import { readCatalogue } from '@minomarkt/medusa/src/workflows/menu/read-catalogue';
import { readOwnerSettings } from '@minomarkt/medusa/src/workflows/settings/read/owner-settings';
import { PriceRule, TermKind } from '@minomarkt/shared/values/catalogue';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import { choicesOf, dishesOf } from './catalogue.ts';

const PHOTOS_PER_PAGE = 20;
const LOADERS = [
    loadCatalogue,
    loadCustomers,
    loadStaff,
    loadSettings,
    loadTerms,
    loadChoices,
    loadPackages,
    loadDishDetails,
    loadCoupons,
];

let shop: StartedShop;
let site: Server;
let isSiteUp = true;

const everyPhoto = photos.map(({ alternativeText, file }, place) => ({
    address: `/media/${file}`,
    alternativeText: alternativeText ?? '',
    id: String(place + 1),
    name: file,
}));

async function startSite(): Promise<string> {
    site = createServer(({ url = '' }, response) => {
        const page = Number(
            new URL(url, 'http://site.example.test').searchParams.get('page') ??
                1,
        );
        response
            .writeHead(isSiteUp ? 200 : 503, {
                'content-type': 'application/json',
            })
            .end(
                JSON.stringify({
                    folders: [],
                    pages: Math.ceil(everyPhoto.length / PHOTOS_PER_PAGE),
                    photos: everyPhoto.slice(
                        (page - 1) * PHOTOS_PER_PAGE,
                        page * PHOTOS_PER_PAGE,
                    ),
                }),
            );
    });
    await new Promise<void>((resolve) => {
        site.listen(0, '127.0.0.1', resolve);
    });
    const address = site.address();
    if (address === null || typeof address === 'string') {
        throw new Error('The pretend site has no port.');
    }
    return `http://127.0.0.1:${address.port}`;
}

async function loadEverything(): Promise<void> {
    for (const load of LOADERS) {
        await load({ args: [], container: shop.scope });
    }
}

async function countEverything() {
    const { scope } = shop;
    const all = { select: ['id'], take: null };
    const products = scope.resolve(Modules.PRODUCT);
    const promotions = scope.resolve(Modules.PROMOTION);
    const packagesService = scope.resolve<PackagesService>(PACKAGES_MODULE);
    const lists = {
        campaigns: await promotions.listCampaigns({}, all),
        choices: await choicesOf(scope).listChoices({}, all),
        couponRules: await scope
            .resolve<CouponsService>(COUPONS_MODULE)
            .listCouponRules({}, all),
        dishChoices: await choicesOf(scope).listDishChoices({}, all),
        dishGroups: await choicesOf(scope).listDishChoiceGroups({}, all),
        groups: await choicesOf(scope).listChoiceGroups({}, all),
        logs: await scope
            .resolve<StaffService>(STAFF_MODULE)
            .listActionLogs({}, all),
        offers: await scope.resolve(Modules.PRICING).listPriceLists({}, all),
        packageItems: await packagesService.listPackageItems({}, all),
        packages: await packagesService.listPackageDetails({}, all),
        pickupDays: await scope
            .resolve<PickupService>(PICKUP_MODULE)
            .listPickupDays({}, all),
        products: await products.listProducts({}, all),
        promotions: await promotions.listPromotions({}, all),
        settingVersions: await scope
            .resolve<SystemService>(SYSTEM_MODULE)
            .listSettingVersions({}, all),
        terms: await dishesOf(scope).listDishTerms({}, all),
        variants: await products.listProductVariants({}, all),
        versions: await dishesOf(scope).listCatalogueVersions({}, all),
    };
    return Object.fromEntries(
        Object.entries(lists).map(([name, rows]) => [name, rows.length]),
    );
}

function dishNamed(
    menu: Awaited<ReturnType<typeof readCatalogue>>,
    key: string,
) {
    const address = dishes.find((dish) => dish.key === key)?.address;
    const dish = menu.dishes.find((one) => one.address === address);
    if (!dish) {
        throw new Error(`The menu has no ${key}.`);
    }
    return dish;
}

beforeAll(async () => {
    vi.stubEnv('LOCAL_CUSTOMER_PASSWORD', 'invented customer password');
    vi.stubEnv('LOCAL_OWNER_PASSWORD', 'invented owner password');
    vi.stubEnv('LOCAL_STAFF_PASSWORD', 'invented staff password');
    shop = await startShop({ settings: { SITE_URL: await startSite() } });
    isSiteUp = false;
    await loadEverything();
});

afterAll(async () => {
    vi.unstubAllEnvs();
    try {
        await shop.stop();
    } finally {
        site.close();
    }
});

it('loads without the site, and adds the photos once it answers', async () => {
    const before = await readCatalogue(shop.scope, null);
    expect(dishNamed(before, 'pizza-zonnewijzer').photos).toEqual([]);

    isSiteUp = true;
    await loadEverything();

    const menu = await readCatalogue(shop.scope, null);
    expect(dishNamed(menu, 'pizza-zonnewijzer').photos).toMatchObject([
        { address: '/media/pizza-zonnewijzer.webp' },
        { address: '/media/keuken.webp' },
    ]);
    expect(
        menu.categories.find(({ address }) => address === 'proef-pizzas'),
    ).toMatchObject({
        kind: 'pizza',
        photo: { address: '/media/pizza-zonnewijzer.webp' },
    });
    expect(
        menu.packages.find(({ address }) => address === 'pakket-tandem'),
    ).toMatchObject({
        photo: { address: '/media/pakket-duo.webp' },
        squarePhoto: { address: '/media/pakket-duo-vierkant.webp' },
    });
});

it('adds nothing at the next load', async () => {
    const before = await countEverything();
    expect(before).toMatchObject({
        choices: choiceGroups.flatMap(({ choices }) => choices).length,
        groups: choiceGroups.length,
        offers: offers.length,
        packages: packages.length,
        promotions: coupons.length,
        terms: terms.length,
    });

    await loadEverything();

    expect(await countEverything()).toEqual(before);
});

it('has the four rules of a package, and a package that waits', async () => {
    const packagesService =
        shop.scope.resolve<PackagesService>(PACKAGES_MODULE);
    const details = await packagesService.listPackageDetails({});
    expect(new Set(details.map((row) => row.price_rule))).toEqual(
        new Set(Object.values(PriceRule)),
    );
    const [waiting] = await shop.scope
        .resolve(Modules.PRODUCT)
        .listProducts({ handle: 'pakket-lentefris' });
    expect(waiting?.status).toBe(ProductStatus.DRAFT);
    expect(
        details.find((row) => row.product_id === waiting?.id)?.publish_at,
    ).not.toBeNull();
});

it('gives one dish its own price, name, stock and choice', async () => {
    const menu = await readCatalogue(shop.scope, null);
    const choicesIn = (key: string) =>
        dishNamed(menu, key).choiceGroups.flatMap(({ choices }) => choices);
    const compass = choicesIn('pizza-kompas');
    const sundial = choicesIn('pizza-zonnewijzer');

    expect(compass.find(({ label }) => label === 'Dik')?.priceCents).toBe(60);
    expect(sundial.find(({ label }) => label === 'Dik')?.priceCents).toBe(110);
    expect(compass.map(({ label }) => label)).toContain('Rand met extra kaas');
    expect(sundial.map(({ label }) => label)).toContain('Gevulde rand');

    const [offUntil] = await choicesOf(shop.scope).listChoices({
        label: 'Champignons',
    });
    expect(offUntil).toMatchObject({ available: false });
    expect(offUntil?.off_until).not.toBeNull();
});

it('shows the running offer and not the others', async () => {
    const menu = await readCatalogue(shop.scope, null);
    expect(dishNamed(menu, 'calzone-vuurtoren').offer).toMatchObject({
        priceCents: 1049,
    });
    expect(dishNamed(menu, 'rol-tuinhek').offer).toBeNull();
    expect(dishNamed(menu, 'schaal-kampvuur').offer).toBeNull();
    expect(dishNamed(menu, 'salade-boomgaard').offer).toBeNull();
});

it('makes every coupon, also one that is over and one that is off', async () => {
    const rows = await readCouponRows(shop.scope);
    const rowOf = (code: string) => rows.find((row) => row.code === code);

    expect(rows.map(({ code }) => code).toSorted()).toEqual(
        coupons.map(({ code }) => code).toSorted(),
    );
    expect(rowOf('PROEFOUD')?.endsAt?.getTime()).toBeLessThan(Date.now());
    expect(rowOf('PROEFSTRAKS')?.startsAt?.getTime()).toBeGreaterThan(
        Date.now(),
    );
    expect(rowOf('PROEFUIT')?.isOn).toBe(false);
    expect(rowOf('PROEFVRIEND')?.conditions.allowedEmails).toEqual([
        'noor@example.test',
        '*@vrienden.example.test',
    ]);
    const { content } = await readOwnerSettings(
        shop.scope,
        SettingGroup.Welcome,
    );
    expect(content).toEqual({
        enabled: true,
        promotionId: rowOf('PROEFWELKOM')?.promotionId,
    });
});

it('fills the settings of the owner and two other pickup days', async () => {
    const { scope } = shop;
    const contentOf = async (group: SettingGroup) =>
        (await readOwnerSettings(scope, group)).content;

    expect(await contentOf(SettingGroup.Company)).toMatchObject({
        address: settings.company.address,
        legalName: settings.company.name,
        logo: { address: '/media/logo-proefkeuken.svg' },
    });
    expect(await contentOf(SettingGroup.Restaurant)).toMatchObject({
        paymentAccepted: settings.restaurant.paymentAccepted,
        photo: { address: '/media/zaak.webp' },
    });
    expect(await contentOf(SettingGroup.Ordering)).toMatchObject(
        settings.ordering,
    );
    expect(await contentOf(SettingGroup.Reviews)).toMatchObject(
        settings.reviews,
    );
    expect(await contentOf(SettingGroup.Messages)).toMatchObject(
        settings.messages,
    );

    const days = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupDays({}, { order: { day: 'ASC' } });
    expect(days).toMatchObject([
        { closed: true, reason: 'Schoonmaak van de proefkeuken' },
        { closed: false, closes: '18:00', opens: '14:00' },
    ]);
});

it('links terms and keeps what customers avoid', async () => {
    const { scope } = shop;
    const allergens = await dishesOf(scope).listDishTerms({
        kind: TermKind.Allergen,
    });
    const idOf = (address: string) =>
        allergens.find((term) => term.address === address)?.id;
    const menu = await readCatalogue(scope, null);
    const cake = dishes.find(({ key }) => key === 'taart-honingraat');
    expect(dishNamed(menu, 'taart-honingraat').terms).toHaveLength(
        cake?.terms.length ?? 0,
    );

    const [sam] = await scope
        .resolve(Modules.CUSTOMER)
        .listCustomers({ email: 'sam@example.test' });
    const [profile] = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listCustomerProfiles({ customer_id: sam?.id ?? '' });
    expect(profile?.allergens?.toSorted()).toEqual(
        [idOf('noten'), idOf('sesamzaad')].toSorted(),
    );
    expect(profile?.allergens_consent_at).not.toBeNull();
});
