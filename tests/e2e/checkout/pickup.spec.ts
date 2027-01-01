import { addDays, addMinutes, dayOf, momentOf } from '@minomarkt/shared/dates';
import type { PickupForSite } from '@minomarkt/shared/shapes/site-settings';
import { PickupTimeState, WayToPay } from '@minomarkt/shared/values/order';
import type { TestInfo } from '@playwright/test';
import { z } from 'zod';

import { inDatabase } from '../access/own-staff.ts';
import { expectAccessible } from '../fixtures/accessibility.ts';
import { openStore } from '../fixtures/store.ts';
import { expect, test } from '../pages/catalogue.ts';
import { CheckoutPage } from './checkout-page.ts';

const PREORDER_DAYS = 4;
const TIMES_PER_BROWSER = 4;
const DAY_WITH_ROOM = 2;
const ANOTHER_DAY = 3;

const Taken = z.object({ taken: z.int() });

async function ownTime(
    { time }: CheckoutPage,
    { project, config }: Pick<TestInfo, 'config' | 'project'>,
    place: number,
): Promise<string> {
    const browser = config.projects.findIndex(
        ({ name }) => name === project.name,
    );
    const start = await time
        .locator('option:enabled:not([value=""])')
        .nth(browser * TIMES_PER_BROWSER + place)
        .getAttribute('value');
    return start ?? '';
}

async function chosenDay(checkout: CheckoutPage): Promise<string> {
    return checkout.days
        .getByRole('radio', { checked: true })
        .evaluate((radio) => {
            const input = radio.parentElement?.querySelector('input');
            return radio.getAttribute('value') ?? input?.value ?? '';
        });
}

async function leavePlaces(
    day: string,
    start: string,
    { ordersPerSlot, slotMinutes }: PickupForSite,
    left: number,
): Promise<void> {
    const from = momentOf(day, start);
    const until = addMinutes(from, slotMinutes);
    await inDatabase(async (sql) => {
        const [row] = await sql<unknown[]>`
            select count(*)::int as "taken" from "pickup_booking"
            where "state" = 'active' and "deleted_at" is null
                and "starts_at" < ${until} and "ends_at" > ${from}
        `;
        const { taken } = Taken.parse(row);
        for (let place = taken; place < ordersPerSlot - left; place += 1) {
            const id = crypto.randomUUID();
            await sql`
                insert into "pickup_booking"
                    ("id", "day", "starts_at", "ends_at", "order_id", "state")
                values (
                    ${`pickbook_${id}`}, ${day}, ${from}, ${until},
                    ${`order_${id}`}, 'active'
                )
            `;
        }
    });
}

test('offers the days and times that the shop gives', async ({
    menu,
    page,
    playwright,
}) => {
    const dish = await menu.dish();
    const store = await openStore(playwright);
    const { cartId } = await store.fillCart(WayToPay.Cash, {
        dishAddresses: [dish.address],
    });
    const offered = (await store.pickupDays(cartId))
        .map(({ times }) =>
            times.filter(({ state }) => state !== PickupTimeState.NotOffered),
        )
        .filter((times) => times.length > 0);
    await store.close();
    const checkout = new CheckoutPage(page);
    await checkout.start(dish);
    await expect(checkout.days.getByRole('radio')).toHaveCount(offered.length);
    for (const place of [ANOTHER_DAY, offered.length - 1]) {
        await checkout.chooseDay(place);
        const times = checkout.time.locator('option:not([value=""])');
        for (const [option, time] of [
            [times.first(), offered[place]?.at(0)],
            [times.last(), offered[place]?.at(-1)],
        ] as const) {
            await expect(option).toContainText(`${time?.start}–${time?.end}`);
        }
    }
});

test('keeps the time when another day has it, also with the arrow keys', async ({
    menu,
    page,
}, info) => {
    const checkout = new CheckoutPage(page);
    await checkout.start(await menu.dish());
    await checkout.chooseDay(DAY_WITH_ROOM);
    const freeTimes = () =>
        checkout.time
            .locator('option:enabled:not([value=""])')
            .evaluateAll((options) =>
                options.map((option) => option.getAttribute('value')),
            );
    const first = await freeTimes();
    await checkout.chooseDay(ANOTHER_DAY);
    const second = await freeTimes();
    const shared = first.filter((time) => time && second.includes(time));
    const start = shared.at(info.project.name === 'phone chromium' ? -1 : -2);
    if (!start) {
        throw new Error('The two days need a shared pickup time.');
    }
    await checkout.chooseDay(DAY_WITH_ROOM);
    await checkout.chooseTime(start);
    await checkout.days.getByRole('radio', { checked: true }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(
        checkout.days.getByRole('radio').nth(ANOTHER_DAY),
    ).toBeChecked();
    await expect(checkout.time).toHaveValue(start);
});

test('a full time is in the list and cannot be chosen', async ({
    menu,
    page,
    settings,
}, info) => {
    const checkout = new CheckoutPage(page);
    await checkout.start(await menu.dish());
    await checkout.chooseDay(DAY_WITH_ROOM);
    const start = await ownTime(checkout, info, 1);
    const day = await chosenDay(checkout);
    await leavePlaces(day, start, settings.pickup, 0);
    await page.reload();
    await checkout.chooseDay(DAY_WITH_ROOM);
    const full = checkout.time.locator(`option[value="${start}"]`);
    await expect(full).toHaveText(/\(vol\)$/);
    await expect(full).toBeDisabled();
});

test('two customers want the last place and one gets it', async ({
    menu,
    newVisitor,
    page,
    settings,
}, info) => {
    const both = [page, await newVisitor()].map(
        (visitor) => new CheckoutPage(visitor),
    );
    let start = '';
    for (const checkout of both) {
        await checkout.start(await menu.dish());
        await checkout.fill();
        await checkout.chooseDay(DAY_WITH_ROOM);
        start ||= await ownTime(checkout, info, 2);
        await checkout.chooseTime(start);
        await checkout.note.fill('Laatste plek');
    }
    const [first] = both;
    if (first === undefined) {
        throw new Error('There is no customer.');
    }
    await leavePlaces(await chosenDay(first), start, settings.pickup, 1);
    await Promise.all(both.map(({ submit }) => submit.click()));
    const isReceived = (checkout: CheckoutPage): boolean =>
        checkout.page.url().includes('/bestelling-ontvangen/');
    const isRefused = async ({ form }: CheckoutPage): Promise<boolean> =>
        (await form.getByText(/Kies een ander tijdstip/).count()) > 0;
    await expect
        .poll(
            async () => [
                both.filter((one) => isReceived(one)).length,
                (await Promise.all(both.map(isRefused))).filter(Boolean).length,
            ],
            { timeout: 50_000 },
        )
        .toEqual([1, 1]);
    const other = both.find((one) => !isReceived(one));
    await expect(other?.note ?? page.locator('main')).toHaveValue(
        'Laatste plek',
    );
    await expect(other?.box ?? page.locator('main')).toBeChecked();
    await other?.chooseDay(ANOTHER_DAY);
    await expect(async () => {
        if (other !== undefined && !isReceived(other)) {
            await other.submit.click();
        }
        await expect
            .poll(() => both.filter((one) => isReceived(one)).length, {
                timeout: 5000,
            })
            .toBe(2);
    }).toPass();
    await other?.isReceived();
});

test(
    'a preorder dish offers only its day, with the reason',
    {
        annotation: {
            description: '2.5 with two preorder days: pickup-part.test.tsx',
            type: 'scenario in a unit test',
        },
    },
    async ({ make, menu, page }) => {
        const checkout = new CheckoutPage(page);
        const today = dayOf(new Date());
        const own = await make.dish({
            details: {
                order_until: momentOf(
                    addDays(today, PREORDER_DAYS - 1),
                    '18:00',
                ).toISOString(),
                preorder_day: addDays(today, PREORDER_DAYS),
            },
        });
        await checkout.start(await menu.shown(own));
        await expect(checkout.days.getByRole('radio')).toHaveCount(1);
        await expect(checkout.form).toContainText(
            'Je bestelling bevat een voorbestelling. Afhalen kan alleen op',
        );
        await expectAccessible(page);
    },
);

test(
    'a checkout that stays open reads the times again and names a lost one',
    {
        annotation: {
            description:
                '2.1 and 2.3: read-pickup-for-cart.test.ts; 2.6: pickup-part.test.tsx',
            type: 'scenario in a unit test',
        },
    },
    async ({ menu, page, settings }, info) => {
        const checkout = new CheckoutPage(page);
        await checkout.start(await menu.dish());
        await checkout.chooseDay(DAY_WITH_ROOM);
        const start = await ownTime(checkout, info, 3);
        await checkout.chooseTime(start);
        const day = await chosenDay(checkout);
        await leavePlaces(day, start, settings.pickup, 0);
        await page.evaluate(() => {
            document.dispatchEvent(
                new Event('visibilitychange', { bubbles: true }),
            );
        });
        await expect(checkout.form.getByRole('alert').first()).toContainText(
            `Je afhaalmoment van ${start}`,
        );
        await expect(checkout.time).toHaveValue('');
    },
);
