import { expect, test as base } from '../fixtures.ts';
import { Lock } from '../live/lock.ts';
import { MAIN_PAGES, opensCleanly, reachesTheCheckout } from '../live/round.ts';
import { Payment } from '../pages/checkout-page.ts';
import { SITE } from '../server/run.ts';

const test = base.extend<{ lock: Lock }>({
    lock: async ({ context }, use) => {
        await use(await Lock.on(context, SITE.origin));
    },
});

test.describe(
    'the round for the live site, tried on the local one',
    { tag: '@phone' },
    () => {
        test('opens the main pages without errors', async ({ lock, page }) => {
            for (const path of MAIN_PAGES) {
                await opensCleanly(page, lock, path);
            }
        });

        test('reaches the checkout and cannot place the order', async ({
            checkout,
            hand,
            lock,
            orderWindow,
            page,
            shopping,
            storefront,
        }) => {
            expect(lock.refused).toEqual([]);
            await reachesTheCheckout(page, {
                checkout,
                orderWindow,
                storefront,
            });
            await checkout.fill(Payment.Cash);
            await hand.press(checkout.placeOrder);

            const answers = await page.evaluate(async () => {
                const form =
                    document.querySelector<HTMLFormElement>('form.checkout');
                if (!form) {
                    return ['there is no form'];
                }
                const send = (url: string, method: string): Promise<string> =>
                    fetch(url, {
                        ...(method === 'POST'
                            ? { body: new FormData(form) }
                            : {}),
                        method,
                    }).then(
                        () => `${method} ${url} got through`,
                        () => 'refused',
                    );
                form.submit();
                form.requestSubmit();
                navigator.sendBeacon('/?wc-ajax=checkout', new FormData(form));

                return Promise.all([
                    send('/?wc-ajax=checkout', 'POST'),
                    send('/?wc-ajax=checkout', 'GET'),
                    send('/afrekenen/', 'POST'),
                    send('/wp-json/wc/store/v1/checkout', 'POST'),
                    send('/wp-admin/admin-ajax.php', 'POST'),
                ]);
            });

            expect(new Set(answers)).toEqual(new Set(['refused']));
            await expect(page).toHaveURL(/\/afrekenen\/$/);
            expect((await shopping.savedCart()).count).toBe(1);
            expect(
                lock.refused.filter((url) => url.endsWith('wc-ajax=checkout'))
                    .length,
            ).toBeGreaterThan(1);
        });

        test('cannot send a form', async ({ lock, page }) => {
            await page.goto('/contact/');
            const answers = await page.evaluate(async () => {
                const forms = [
                    ...document.querySelectorAll<HTMLFormElement>(
                        'form[method="post" i]',
                    ),
                ];
                forms.forEach((form) => form.submit());

                return Promise.all(
                    forms.map((form) =>
                        fetch(form.action, {
                            body: new FormData(form),
                            method: 'POST',
                        }).then(
                            () => 'got through',
                            () => 'refused',
                        ),
                    ),
                );
            });
            expect(answers.length).toBeGreaterThan(0);
            expect(new Set(answers)).toEqual(new Set(['refused']));
            expect(lock.refused.length).toBeGreaterThan(0);
        });
    },
);
