import { randomUUID } from 'node:crypto';

import {
    createCustomersWorkflow,
    createInventoryLevelsWorkflow,
    createProductCategoriesWorkflow,
    createProductsWorkflow,
    createProductTagsWorkflow,
    createUsersWorkflow,
    updateCampaignsWorkflow,
    updateProductCategoriesWorkflow,
} from '@medusajs/core-flows';
import type { ExecArgs } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
    PriceListStatus,
    PriceListType,
    ProductStatus,
} from '@medusajs/framework/utils';
import { CHOICES_MODULE } from '@minomarkt/medusa/src/modules/choices/index';
import type { ChoicesService } from '@minomarkt/medusa/src/modules/choices/service';
import { DISH_MODULE } from '@minomarkt/medusa/src/modules/dish/index';
import type { DishService } from '@minomarkt/medusa/src/modules/dish/service';
import { PEOPLE_MODULE } from '@minomarkt/medusa/src/modules/people/index';
import type { PeopleService } from '@minomarkt/medusa/src/modules/people/service';
import {
    hashSecret,
    makeSecret,
} from '@minomarkt/medusa/src/modules/printing/stations';
import { actorOf } from '@minomarkt/medusa/src/modules/staff/access/log';
import {
    findMember,
    toStaffPerson,
} from '@minomarkt/medusa/src/modules/staff/access/staff-person';
import { STAFF_MODULE } from '@minomarkt/medusa/src/modules/staff/index';
import type { StaffService } from '@minomarkt/medusa/src/modules/staff/service';
import type { Fields } from '@minomarkt/medusa/src/modules/system/settings/change';
import { TELEGRAM_MODULE } from '@minomarkt/medusa/src/modules/telegram/index';
import type { TelegramService } from '@minomarkt/medusa/src/modules/telegram/service';
import { readDishVariantId } from '@minomarkt/medusa/src/workflows/catalogue/dish-variant';
import { stateOfChoices } from '@minomarkt/medusa/src/workflows/catalogue/read/read-dish-choices';
import { readLastVersionId } from '@minomarkt/medusa/src/workflows/catalogue/read-version';
import { saveChoiceGroup } from '@minomarkt/medusa/src/workflows/catalogue/save-choice-group';
import { saveDish } from '@minomarkt/medusa/src/workflows/catalogue/save-dish';
import { saveDishChoices } from '@minomarkt/medusa/src/workflows/catalogue/save-dish-choices';
import { savePackage } from '@minomarkt/medusa/src/workflows/catalogue/save-package';
import { saveTerm } from '@minomarkt/medusa/src/workflows/catalogue/save-term';
import { setOffer } from '@minomarkt/medusa/src/workflows/catalogue/set-offer';
import { readDishChoiceRows } from '@minomarkt/medusa/src/workflows/catalogue/write-dish-choices';
import { askPhotos } from '@minomarkt/medusa/src/workflows/content/ask-photos';
import { CouponWork } from '@minomarkt/medusa/src/workflows/customers/check-coupon-change';
import { CouponInput } from '@minomarkt/medusa/src/workflows/customers/coupon-input';
import { readCouponRows } from '@minomarkt/medusa/src/workflows/customers/read/coupon-rows';
import { runSaveCoupon } from '@minomarkt/medusa/src/workflows/customers/save-coupon';
import { saveAllergens } from '@minomarkt/medusa/src/workflows/menu/save-allergens';
import { closeDay } from '@minomarkt/medusa/src/workflows/orders/close-day';
import {
    saveStation,
    StationWork,
} from '@minomarkt/medusa/src/workflows/printing/save-station';
import { startSaving } from '@minomarkt/medusa/src/workflows/settings/change-settings';
import { readOwnerSettings } from '@minomarkt/medusa/src/workflows/settings/read/owner-settings';
import { setDayHours } from '@minomarkt/medusa/src/workflows/settings/set-day-hours';
import { confirmMailbox } from '@minomarkt/medusa/src/workflows/shop-mailbox/confirm-mailbox';
import { telegramSetup } from '@minomarkt/medusa/src/workflows/telegram/telegram-setup';
import { toEuros } from '@minomarkt/money';
import { addDays, dayOf, momentOf } from '@minomarkt/shared/dates';
import {
    BotKey,
    botKeyName,
    ChatService,
} from '@minomarkt/shared/settings/telegram';
import type { NamedPhoto } from '@minomarkt/shared/shapes/photos';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import { ChatEvent } from '@minomarkt/shared/values/message-kinds';
import { VatClass } from '@minomarkt/shared/values/order';
import { ActorKind, Channel, LinkKind } from '@minomarkt/shared/values/people';
import { FormKind } from '@minomarkt/shared/values/requests';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import {
    categories,
    choiceGroups,
    dishes,
    offer,
    packages,
    type PhotoKey,
    photoFile,
    photos,
    tags,
    terms,
} from './catalogue.ts';
import { makeOrders } from './orders.ts';
import {
    coupons,
    customers,
    pickupDays,
    printStation,
    settings,
    staff,
} from './people.ts';
import { dateOf, idOf } from './tools.ts';

type Container = ExecArgs['container'];
type Ids = ReadonlyMap<string, string>;
type Photos = ReadonlyMap<PhotoKey, Omit<NamedPhoto, 'id' | 'name'> & {
    readonly photo_id: string;
}>;

const BOT = 'proefbot';
const BOT_TOKEN = '7000000001:invented-token-of-the-pretend-telegram';
const GROUP_CHAT = '-1000000000001';
const CONSENT = 'Ja, dit zijn verzonnen gegevens van de proefkeuken.';
const FIRST_OLD_NUMBER = 1001;
const MIDNIGHT = '00:00';
const MOLLIE_KEY = 'test_invented_key_of_the_pretend_mollie';
const ONLY_OPTION = 'Uitvoering';
const ONLY_VALUE = 'Standaard';
const PASSWORDS = 'emailpass';

function idsOf(ids: Ids, keys: readonly string[]): string[] {
    return keys.map((key) => idOf(ids, key));
}

function only<Made>(rows: readonly Made[]): Made {
    const [row] = rows;
    if (row === undefined) {
        throw new Error('Medusa gave no record back.');
    }
    return row;
}

function newAct() {
    return {
        actor: { kind: ActorKind.System },
        channel: Channel.System,
        key: randomUUID(),
    } as const;
}

function readPassword(name: string): string {
    const password = process.env[name];
    if (!password) {
        throw new Error(`${name} is missing. Copy .env.example to .env.`);
    }
    return password;
}

async function makeCategories(container: Container): Promise<Ids> {
    const { result } = await createProductCategoriesWorkflow(container).run({
        input: {
            product_categories: categories.map((category, rank) => ({
                description: category.text,
                handle: category.address,
                is_active: true,
                metadata: {
                    hidden_places: category.hiddenPlaces,
                    home_name: category.homeName,
                    home_position: category.homePosition,
                    kind: category.kind,
                    search_description: category.searchDescription,
                    search_title: category.searchTitle,
                },
                name: category.name,
                rank,
            })),
        },
    });
    return new Map(
        categories.map(({ address, key }) => [
            key,
            only(result.filter(({ handle }) => handle === address)).id,
        ]),
    );
}

async function makeTags(container: Container): Promise<Ids> {
    const { result } = await createProductTagsWorkflow(container).run({
        input: {
            product_tags: tags.map(({ name }) => ({ value: name })),
        },
    });
    return new Map(
        tags.map(({ key, name }) => [
            key,
            only(result.filter(({ value }) => value === name)).id,
        ]),
    );
}

async function makeDishes(container: Container): Promise<Ids> {
    const categoryIds = await makeCategories(container);
    const tagIds = await makeTags(container);
    const store = only(await container.resolve(Modules.STORE).listStores());
    const profile = only(
        await container.resolve(Modules.FULFILLMENT).listShippingProfiles(),
    );
    const { result } = await createProductsWorkflow(container).run({
        input: {
            products: dishes.map((dish, place) => ({
                category_ids: idsOf(categoryIds, dish.categories),
                description: dish.text,
                handle: dish.address,
                metadata: { google_id: String(FIRST_OLD_NUMBER + place) },
                options: [{ title: ONLY_OPTION, values: [ONLY_VALUE] }],
                sales_channels: [{ id: store.default_sales_channel_id ?? '' }],
                shipping_profile_id: profile.id,
                status:
                    dish.state === 'published'
                        ? ProductStatus.PUBLISHED
                        : ProductStatus.DRAFT,
                subtitle: dish.shortText,
                tag_ids: idsOf(tagIds, dish.tags),
                title: dish.name,
                variants: [
                    {
                        allow_backorder: dish.allowBackorder,
                        manage_inventory: dish.stock !== null,
                        options: { [ONLY_OPTION]: ONLY_VALUE },
                        prices: [
                            {
                                amount: Number(toEuros(dish.priceCents)),
                                currency_code: 'eur',
                            },
                        ],
                        sku: `PROEF-${String(place + 1).padStart(3, '0')}`,
                        title: dish.name,
                        weight: dish.weightGrams ?? undefined,
                    },
                ],
            })),
        },
    });
    return new Map(
        dishes.map(({ address, key }) => [
            key,
            only(result.filter(({ handle }) => handle === address)).id,
        ]),
    );
}

async function makeDetails(container: Container, dishIds: Ids): Promise<void> {
    const now = new Date();
    const today = dayOf(now);
    await container.resolve<DishService>(DISH_MODULE).createDishDetails(
        dishes.map((dish, position) => ({
            allergens_checked_at: dish.areAllergensChecked ? now : null,
            available: dish.availability !== 'off',
            deposit_cents: dish.depositCents ?? 0,
            extras: idsOf(dishIds, dish.extras),
            hidden: dish.isHidden,
            low_stock_at: dish.lowStockAt,
            mail_note: dish.noteInMail || null,
            off_until:
                dish.availability === 'off_until_tomorrow'
                    ? momentOf(addDays(today, 1), MIDNIGHT)
                    : null,
            one_per_order: dish.isOncePerOrder,
            order_until: dish.preorder && dateOf(dish.preorder.orderUntil),
            packaged: dish.isPackaged,
            position,
            preorder_day:
                dish.preorder && addDays(today, dish.preorder.pickupInDays),
            product_id: idOf(dishIds, dish.key),
            publish_at: null,
            related_address: dish.related?.button.address ?? null,
            related_button: dish.related?.button.text ?? null,
            related_new_tab: dish.related?.button.opensNewTab ?? false,
            related_text: dish.related?.text ?? null,
            related_title: dish.related?.title ?? null,
            search_description: dish.searchDescription || null,
            search_title: dish.searchTitle || null,
            unit: dish.unit,
            usage_text: dish.usage || null,
        })),
    );
}

async function makeVat(container: Container, dishIds: Ids): Promise<void> {
    const service = container.resolve(Modules.TAX);
    const rates = await service.listTaxRates({ code: Object.values(VatClass) });
    await service.createTaxRateRules(
        dishes.flatMap(({ key, vat }) =>
            vat === null
                ? []
                : [
                      {
                          reference: 'product',
                          reference_id: idOf(dishIds, key),
                          tax_rate_id: only(
                              rates.filter(({ code }) => code === vat),
                          ).id,
                      },
                  ],
        ),
    );
}

async function makeStock(container: Container, dishIds: Ids): Promise<void> {
    const location = only(
        await container.resolve(Modules.STOCK_LOCATION).listStockLocations({}),
    );
    const counted = dishes.filter(({ stock }) => stock !== null);
    const { data } = await container
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'product',
            fields: ['id', 'variants.inventory_items.inventory_item_id'],
            filters: { id: counted.map(({ key }) => idOf(dishIds, key)) },
        });
    await createInventoryLevelsWorkflow(container).run({
        input: {
            inventory_levels: counted.flatMap(({ key, stock }) =>
                data
                    .filter(({ id }) => id === idOf(dishIds, key))
                    .flatMap(({ variants }) => variants)
                    .flatMap((variant) => variant?.inventory_items ?? [])
                    .flatMap((item) =>
                        item
                            ? [
                                  {
                                      inventory_item_id: item.inventory_item_id,
                                      location_id: location.id,
                                      stocked_quantity: stock ?? 0,
                                  },
                              ]
                            : [],
                    ),
            ),
        },
    });
}

export async function makeCatalogue(container: Container): Promise<Ids> {
    const dishIds = await makeDishes(container);
    await makeDetails(container, dishIds);
    await makeVat(container, dishIds);
    await makeStock(container, dishIds);
    return dishIds;
}

async function makeSignIn(
    container: Container,
    account: 'customer_id' | 'user_id',
    id: string,
    email: string,
    passwordSetting: string,
): Promise<void> {
    const auth = container.resolve(Modules.AUTH);
    const { authIdentity, error } = await auth.register(PASSWORDS, {
        body: { email, password: readPassword(passwordSetting) },
    });
    if (!authIdentity) {
        throw new Error(`No sign-in for ${email}: ${error ?? 'no reason'}`);
    }
    await auth.updateAuthIdentities({
        app_metadata: { [account]: id },
        id: authIdentity.id,
    });
}

async function makeStaff(container: Container): Promise<StaffPerson> {
    const service = container.resolve<StaffService>(STAFF_MODULE);
    for (const person of staff) {
        const { email, firstName, lastName, role, telegram } = person;
        const { result } = await createUsersWorkflow(container).run({
            input: {
                users: [{ email, first_name: firstName, last_name: lastName }],
            },
        });
        const { id } = only(result);
        await makeSignIn(
            container,
            'user_id',
            id,
            email,
            person.passwordSetting,
        );
        await service.createStaffMembers({
            email,
            name: `${firstName} ${lastName}`,
            on: true,
            role,
            user_id: id,
        });
        const member = only(await service.listStaffMembers({ email }));
        await service.createStaffAccounts({
            staff_member_id: member.id,
            telegram_user_id: telegram,
        });
    }
    const { id } = only(
        await service.listStaffMembers({ email: staff[0].email }),
    );
    const owner = await findMember(container, { id });
    if (!owner) {
        throw new Error('The seed has no owner.');
    }
    return toStaffPerson(owner, true);
}

async function makeTerms(container: Container): Promise<Ids> {
    for (const [position, term] of terms.entries()) {
        const { address, description, kind, name } = term;
        await saveTerm(container).run({
            input: {
                ...newAct(),
                target: { kind, termId: null },
                wanted: { address, description, name, position },
            },
        });
    }
    const rows = await container
        .resolve<DishService>(DISH_MODULE)
        .listDishTerms({}, { select: ['address', 'id', 'kind'], take: null });
    return new Map(
        terms.map(({ address, key, kind }) => [
            key,
            only(
                rows.filter(
                    (row) => row.address === address && row.kind === kind,
                ),
            ).id,
        ]),
    );
}

async function makeCustomers(
    container: Container,
    dishIds: Ids,
    termIds: Ids,
): Promise<Ids> {
    const people = container.resolve<PeopleService>(PEOPLE_MODULE);
    const ids = new Map<string, string>();
    for (const customer of customers) {
        const { email, firstName, key, lastName, phone } = customer;
        const name = { first_name: firstName, last_name: lastName };
        const { result } = await createCustomersWorkflow(container).run({
            input: {
                customersData: [
                    {
                        ...name,
                        addresses: customer.addresses.map((address) => ({
                            ...address,
                            ...name,
                            country_code: 'nl',
                        })),
                        email,
                        has_account: true,
                        phone,
                    },
                ],
            },
        });
        const { id } = only(result);
        ids.set(key, id);
        if (customer.hasPassword) {
            await makeSignIn(
                container,
                'customer_id',
                id,
                email,
                'LOCAL_CUSTOMER_PASSWORD',
            );
        }
        await people.createCustomerProfiles({
            confirmed_email: customer.isEmailConfirmed ? email : null,
            customer_id: id,
            newsletter_consent: customer.wantsNewsletter,
            newsletter_consent_at: customer.wantsNewsletter ? new Date() : null,
            newsletter_consent_text: customer.wantsNewsletter ? CONSENT : null,
            preferred_pickup_time: customer.preferredPickupTime,
            refused_measuring: customer.refusesMeasuring,
        });
        await people.createSavedDishes(
            idsOf(dishIds, customer.savedDishes).map((dishId) => ({
                customer_id: id,
                dish_id: dishId,
            })),
        );
        await saveAllergens(container).run({
            input: {
                actor: { customerId: id, kind: ActorKind.Customer },
                wish: {
                    allergenIds: idsOf(termIds, customer.avoidedAllergens),
                    consent: true,
                    consentText: CONSENT,
                },
            },
        });
    }
    return ids;
}

async function makeChoices(
    container: Container,
    dishIds: Ids,
    termIds: Ids,
): Promise<{ choiceIds: Ids; groupIds: Ids }> {
    const choiceIds = new Map<string, string>();
    const groupIds = new Map<string, string>();
    for (const [position, group] of choiceGroups.entries()) {
        const { choices, help, key, shownWhen, staffName, title } = group;
        await saveChoiceGroup(container).run({
            input: {
                ...newAct(),
                groupId: null,
                state: null,
                wanted: {
                    choices: choices.map((choice) => ({
                        allergen_ids: idsOf(termIds, choice.allergens ?? []),
                        available: (choice.availability ?? 'on') === 'on',
                        id: null,
                        ingredient_id: choice.ingredient
                            ? idOf(termIds, choice.ingredient)
                            : null,
                        label: choice.label,
                        preselected: choice.isDefault ?? false,
                        price_cents: choice.priceCents ?? 0,
                        short_text: choice.shortText ?? null,
                        stock: choice.stock ?? null,
                    })),
                    help_text: help ?? null,
                    kind: group.kind,
                    maximum: group.maximum,
                    minimum: group.minimum,
                    position,
                    required: group.isRequired,
                    shown_when: shownWhen
                        ? {
                              choice_ids: idsOf(choiceIds, shownWhen.choices),
                              group_id: idOf(groupIds, shownWhen.group),
                          }
                        : null,
                    staff_name: staffName,
                    title,
                },
            },
        });
        const row = only(
            await container
                .resolve<ChoicesService>(CHOICES_MODULE)
                .listChoiceGroups(
                    { staff_name: staffName },
                    { relations: ['choices'] },
                ),
        );
        groupIds.set(key, row.id);
        for (const choice of choices) {
            const made = row.choices.filter(
                ({ label }) => label === choice.label,
            );
            choiceIds.set(choice.key, only(made).id);
        }
    }
    for (const dish of dishes) {
        if (dish.choiceGroups.length === 0) {
            continue;
        }
        const productId = idOf(dishIds, dish.key);
        const rows = await readDishChoiceRows(container, productId);
        await saveDishChoices(container).run({
            input: {
                ...newAct(),
                productId,
                state: stateOfChoices(rows),
                wanted: {
                    choices: dish.choiceChanges.map((change) => ({
                        available: change.availability
                            ? change.availability === 'on'
                            : null,
                        choice_id: idOf(choiceIds, change.choice),
                        label: change.label ?? null,
                        price_cents: change.priceCents ?? null,
                        stock: change.stock ?? null,
                    })),
                    group_ids: idsOf(groupIds, dish.choiceGroups),
                },
            },
        });
    }
    return { choiceIds, groupIds };
}

async function readPhotos(): Promise<Photos> {
    const first = await askPhotos({});
    const others = await Promise.all(
        Array.from({ length: Math.max(0, first.pages - 1) }, (_, place) =>
            askPhotos({ page: place + 2 }),
        ),
    );
    const found = [first, ...others].flatMap((list) => list.photos);
    return new Map(
        photos.map(({ key }) => {
            const { id, name: _, ...photo } = only(
                found.filter(({ name }) => name === photoFile(key)),
            );
            return [key, { ...photo, photo_id: id }];
        }),
    );
}

function photoOf(shown: Photos, key: PhotoKey) {
    const photo = shown.get(key);
    if (photo === undefined) {
        throw new Error(`The site has no photo ${key}.`);
    }
    return photo;
}

async function finishDishes(
    container: Container,
    dishIds: Ids,
    termIds: Ids,
    shown: Photos,
): Promise<void> {
    for (const dish of dishes) {
        const productId = idOf(dishIds, dish.key);
        await saveDish(container).run({
            input: {
                ...newAct(),
                change: {
                    photos: dish.photos.map((key) => photoOf(shown, key)),
                    term_ids: idsOf(termIds, dish.terms),
                },
                productId,
                version: await readLastVersionId(container, productId),
            },
        });
    }
    const rows = await container
        .resolve(Modules.PRODUCT)
        .listProductCategories({}, { take: null });
    for (const { address, photo: key } of categories) {
        if (key === null) {
            continue;
        }
        const row = only(rows.filter(({ handle }) => handle === address));
        const photo = photoOf(shown, key);
        await updateProductCategoriesWorkflow(container).run({
            input: {
                selector: { id: row.id },
                update: {
                    metadata: {
                        ...row.metadata,
                        photo_address: photo.address,
                        photo_id: photo.photo_id,
                    },
                },
            },
        });
    }
}

async function makeOffer(container: Container, dishIds: Ids): Promise<void> {
    await setOffer(container).run({
        input: {
            ...newAct(),
            list: {
                ends_at: dateOf(offer.endsAt).toISOString(),
                starts_at: dateOf(offer.startsAt).toISOString(),
                status: PriceListStatus.ACTIVE,
                title: offer.name,
                type: PriceListType.SALE,
            },
            listId: null,
            prices: {
                create: await Promise.all(
                    offer.prices.map(async ({ dish, priceCents }) => ({
                        amount: Number(toEuros(priceCents)),
                        currency_code: 'eur',
                        variant_id: await readDishVariantId(
                            container,
                            idOf(dishIds, dish),
                        ),
                    })),
                ),
                delete: [],
                update: [],
            },
        },
    });
}

async function makePackages(
    container: Container,
    dishIds: Ids,
    shown: Photos,
): Promise<Ids> {
    for (const [position, one] of packages.entries()) {
        const square = one.squarePhoto && photoOf(shown, one.squarePhoto);
        await savePackage(container).run({
            input: {
                ...newAct(),
                change: {
                    description: one.description,
                    handle: one.address,
                    items: one.items.map(({ amount, dish }) => ({
                        amount,
                        product_id: idOf(dishIds, dish),
                    })),
                    photos: [photoOf(shown, one.photo)],
                    position,
                    price:
                        one.price.rule === PriceRule.Percent
                            ? {
                                  percentHundredths: one.price.percent * 100,
                                  rule: one.price.rule,
                              }
                            : one.price,
                    publish_at: null,
                    search_description: one.searchDescription || null,
                    search_title: one.searchTitle || null,
                    square_photo: square
                        ? { address: square.address, photo_id: square.photo_id }
                        : null,
                    status: ProductStatus.PUBLISHED,
                    subtitle: one.subtitle,
                    title: one.name,
                },
                productId: null,
                version: null,
            },
        });
    }
    const rows = await container
        .resolve(Modules.PRODUCT)
        .listProducts(
            { handle: packages.map(({ address }) => address) },
            { select: ['handle', 'id'] },
        );
    return new Map(
        packages.map(({ address, key }) => [
            key,
            only(rows.filter(({ handle }) => handle === address)).id,
        ]),
    );
}

async function save(
    container: Container,
    owner: StaffPerson,
    group: SettingGroup,
    content: Fields,
    keys: Readonly<Record<string, string>> = {},
): Promise<void> {
    const { version } = await readOwnerSettings(container, group);
    await startSaving(container, owner, group, { content, keys, version });
}

async function makeCoupons(
    container: Container,
    owner: StaffPerson,
    dishIds: Ids,
): Promise<void> {
    const act = { channel: Channel.Dashboard, person: owner };
    for (const coupon of coupons) {
        await runSaveCoupon(container, act, {
            coupon: CouponInput.parse({
                code: coupon.code,
                conditions: {
                    allowedEmails: coupon.allowedEmails ?? [],
                    maximumCents: coupon.maximumCents ?? null,
                    maximumPieces: coupon.maximumPieces ?? null,
                    minimumCents: coupon.minimumCents ?? null,
                    notCategoryIds: [],
                    notDishIds: [],
                    notWithOffers: false,
                    onlyCategoryIds: [],
                    onlyDishIds: idsOf(dishIds, coupon.onlyDishes ?? []),
                    standsAlone: coupon.standsAlone ?? false,
                    timesInTotal: null,
                    timesPerPerson: coupon.timesPerPerson ?? null,
                },
                discount: coupon.discount,
                endsOn: null,
                isWelcome: coupon.isWelcomeOffer ?? false,
                note: coupon.note,
                startsOn: coupon.isOver
                    ? addDays(dayOf(new Date()), -40)
                    : null,
            }),
            promotionId: null,
            work: CouponWork.Make,
        });
    }
    const rows = await readCouponRows(container);
    for (const coupon of coupons) {
        const row = only(rows.filter(({ code }) => code === coupon.code));
        if (coupon.isOver && row.campaignId !== null) {
            await updateCampaignsWorkflow(container).run({
                input: {
                    campaignsData: [
                        {
                            ends_at: dateOf({ daysFromNow: -4, time: '00:00' }),
                            id: row.campaignId,
                        },
                    ],
                },
            });
        }
        if (coupon.isWelcomeOffer) {
            await save(container, owner, SettingGroup.Welcome, {
                enabled: true,
                promotionId: row.promotionId,
            });
        }
    }
}

async function makeSettings(
    container: Container,
    owner: StaffPerson,
    shown: Photos,
): Promise<void> {
    const shownPhoto = (key: PhotoKey) => {
        const { photo_id: id, ...photo } = photoOf(shown, key);
        return { ...photo, id };
    };
    const { name, ...company } = settings.company;
    await save(container, owner, SettingGroup.Company, {
        ...company,
        legalName: name,
        logo: shownPhoto('logo-proefkeuken'),
    });
    await save(container, owner, SettingGroup.Restaurant, {
        ...settings.restaurant,
        photo: shownPhoto('zaak'),
    });
    await save(container, owner, SettingGroup.Ordering, settings.ordering);
    await save(container, owner, SettingGroup.Reviews, settings.reviews);
    await save(container, owner, SettingGroup.Keys, {}, {
        mollieKey: MOLLIE_KEY,
    });
    const { code } = await container
        .resolve<PeopleService>(PEOPLE_MODULE)
        .makeLink({
            kind: LinkKind.ShopMailbox,
            subject: owner.id,
            target: settings.messages.shopMailbox,
        });
    await confirmMailbox(container).run({ input: { code } });
    for (const { closes, daysFromNow, opens, reason } of pickupDays) {
        const day = dayOf(dateOf({ daysFromNow, time: '12:00' }));
        await (opens === null
            ? closeDay(container).run({ input: { ...newAct(), day, reason } })
            : setDayHours(container).run({
                  input: {
                      ...newAct(),
                      day,
                      hours: { closes, opens },
                      seen: null,
                  },
              }));
    }
    const id = randomUUID();
    await saveStation(container).run({
        input: {
            actor: actorOf(owner),
            channel: Channel.Dashboard,
            key: id,
            station: { ...printStation, id, keyHash: hashSecret(makeSecret()) },
            work: StationWork.Pair,
        },
    });
    await save(container, owner, SettingGroup.Printing, {
        paper: printStation.paper,
        stationId: id,
    });
}

async function makeTelegram(
    container: Container,
    owner: StaffPerson,
): Promise<void> {
    const own = staff.map(({ firstName, telegram }) => ({
        chat_id: telegram,
        events: [],
        forms: [],
        label: `Privé ${firstName}`,
    }));
    await container
        .resolve<TelegramService>(TELEGRAM_MODULE)
        .createTelegramChats(
            [
                {
                    chat_id: GROUP_CHAT,
                    events: Object.values(ChatEvent),
                    forms: Object.values(FormKind),
                    label: 'Proefkeuken',
                },
                ...own,
            ].map((chat) => ({ ...chat, bot: BOT, on: true, silent: false })),
        );
    await save(
        container,
        owner,
        SettingGroup.Telegram,
        {
            bots: [
                {
                    enabled: true,
                    id: BOT,
                    localWebhookUrl: '',
                    type: ChatService.Telegram,
                },
            ],
        },
        { [botKeyName(BOT, BotKey.Token)]: BOT_TOKEN },
    );
    await telegramSetup(container).run({ input: { person: owner } });
}

export default async function seedShop({
    container,
}: ExecArgs): Promise<void> {
    const [first] = await container
        .resolve(Modules.PRODUCT)
        .listProducts({ handle: dishes.map(({ address }) => address) });
    if (first) {
        throw new Error(
            'This shop is filled already. Empty it with: docker compose down --volumes',
        );
    }
    const shown = await readPhotos();
    const dishIds = await makeCatalogue(container);
    const owner = await makeStaff(container);
    await makeSettings(container, owner, shown);
    await makeTelegram(container, owner);
    const termIds = await makeTerms(container);
    const customerIds = await makeCustomers(container, dishIds, termIds);
    const choices = await makeChoices(container, dishIds, termIds);
    await finishDishes(container, dishIds, termIds, shown);
    await makeOffer(container, dishIds);
    const packageIds = await makePackages(container, dishIds, shown);
    await makeCoupons(container, owner, dishIds);
    await makeOrders({
        ...choices,
        container,
        customerIds,
        dishIds,
        owner,
        packageIds,
    });
}
