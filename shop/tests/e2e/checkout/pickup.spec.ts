import { randomUUID } from 'node:crypto';

import { addMinutes, momentOf } from '@minomarkt/shared/dates';
import type { TestInfo } from '@playwright/test';

import { pickupDays } from '@minomarkt/infra/start-data/data/settings';
import { FlowTag } from '@minomarkt/tests/flows';
import { inDatabase } from '../access/own-staff.ts';
import { expectAccessible } from '../fixtures/accessibility.ts';
import { expect, test } from '../fixtures/shop.ts';
import { CheckoutPage } from './checkout-page.ts';

const DISH = 'taart-honingraat';
const PREORDER = 'feestschaal-lantaarn';
const PLACES_PER_TIME = 5;
const MINUTES_PER_TIME = 15;
const FIRST_HOUR = 13;
const DAY_WITH_ROOM = 2;
const ANOTHER_DAY = 3;

function ownTime(
    { project, config }: Pick<TestInfo, 'config' | 'project'>,
    quarter: number,
): string {
    const place = config.projects.findIndex(({ name }) => name === project.name);
    return `${FIRST_HOUR + place}:${String(quarter * MINUTES_PER_TIME).padStart(2, '0')}`;
}

async function chosenDay(checkout: CheckoutPage): Promise<string> {
    return checkout.days
        .getByRole('radio', { checked: true })
        .evaluate((radio) => {
            const input = radio.parentElement?.querySelector('input');
            return radio.getAttribute('value') ?? input?.value ?? '';
        });
}

async function takePlaces(
    day: string,
    start: string,
    places: number,
): Promise<void> {
    const from = momentOf(day, start);
    const until = addMinutes(from, MINUTES_PER_TIME);
    await inDatabase(async (sql) => {
        for (let place = 0; place < places; place += 1) {
            const id = randomUUID();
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

test('offers seven days that follow the hours and closed days', async ({
    page,
}) => {
    const checkout = new CheckoutPage(page);
    await checkout.start(DISH);
    const closed = pickupDays.filter(({ isClosed }) => isClosed).length;
    const offered = await checkout.days.getByRole('radio').count();
    expect(offered).toBeGreaterThanOrEqual(7 - closed - 1);
    expect(offered).toBeLessThanOrEqual(7 - closed);
    await checkout.chooseDay(ANOTHER_DAY);
    const times = checkout.time.locator('option:not([value=""])');
    await expect(times.first()).toHaveText('12:00 - 12:15');
    await expect(times.last()).toHaveText('20:45 - 21:00');
    const shorter = checkout.days.getByRole('radio').last();
    await shorter.click();
    const lastDay = await times.first().innerText();
    expect(['12:00 - 12:15', '14:00 - 14:15']).toContain(lastDay);
});

test('keeps the time when another day has it, also with the arrow keys', async ({
    page,
}, info) => {
    const checkout = new CheckoutPage(page);
    const start = ownTime(info, 0);
    await checkout.start(DISH);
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
    page,
}, info) => {
    const checkout = new CheckoutPage(page);
    const start = ownTime(info, 1);
    await checkout.start(DISH);
    await checkout.chooseDay(DAY_WITH_ROOM);
    await takePlaces(await chosenDay(checkout), start, PLACES_PER_TIME);
    await page.reload();
    await checkout.chooseDay(DAY_WITH_ROOM);
    const full = checkout.time.locator(`option[value="${start}"]`);
    await expect(full).toHaveText(/\(vol\)$/);
    await expect(full).toBeDisabled();
});

test(
    'two customers want the last place and one gets it',
    { tag: FlowTag.LastPlace },
    async ({ newVisitor, page }, info) => {
        const start = ownTime(info, 2);
        const both = [page, await newVisitor()].map(
            (visitor) => new CheckoutPage(visitor),
        );
        for (const checkout of both) {
            await checkout.start(DISH);
            await checkout.chooseDay(DAY_WITH_ROOM);
            await checkout.chooseTime(start);
            await checkout.fill();
            await checkout.note.fill('Laatste plek');
        }
        const [first] = both;
        if (first === undefined) {
            throw new Error('There is no customer.');
        }
        await takePlaces(
            await chosenDay(first),
            start,
            PLACES_PER_TIME - 1,
        );
        await Promise.all(both.map(({ submit }) => submit.click()));
        const isReceived = (checkout: CheckoutPage): boolean =>
            checkout.page.url().includes('/order-received/');
        const isRefused = async ({ form }: CheckoutPage): Promise<boolean> =>
            (await form.getByText(/Kies een ander tijdstip/).count()) > 0;
        await expect
            .poll(
                async () => [
                    both.filter((one) => isReceived(one)).length,
                    (await Promise.all(both.map(isRefused))).filter(Boolean)
                        .length,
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
        await other?.place();
        await other?.isReceived();
    },
);

test(
    'a preorder dish offers only its day, with the reason',
    {
        annotation: {
            description: '2.5 with two preorder days: pickup-part.test.tsx',
            type: 'scenario in a unit test',
        },
        tag: FlowTag.Preorder,
    },
    async ({ page }) => {
        const checkout = new CheckoutPage(page);
        await checkout.start(PREORDER);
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
    async ({ page }, info) => {
        const start = ownTime(info, 3);
        const checkout = new CheckoutPage(page);
        await checkout.start(DISH);
        await checkout.chooseDay(DAY_WITH_ROOM);
        await checkout.chooseTime(start);
        await takePlaces(await chosenDay(checkout), start, PLACES_PER_TIME);
        await page.evaluate(() => {
            document.dispatchEvent(new Event('visibilitychange'));
        });
        await expect(checkout.form.getByRole('alert').first()).toContainText(
            `Je afhaalmoment van ${start}`,
        );
        await expect(checkout.time).toHaveValue('');
    },
);
