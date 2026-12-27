import {
    REPORT_SETTINGS_MARK,
    REPORTS_ADDRESS,
} from '@minomarkt/web/src/features/error-reports/mark';
import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures/shop.ts';

const REPORTS = 'https://errors.example.test';
const TYPED = {
    email: 'noor.voorbeeld@example.test',
    link: '/afrekenen/order-received/1234/?key=verzonnen-sleutel',
    name: 'Noor Voorbeeld',
    phone: '06 12 34 56 78',
};
const NEVER_IN_A_REPORT = [
    TYPED.email,
    TYPED.name,
    TYPED.phone,
    '0612345678',
    'verzonnen-sleutel',
    'verzonnen-koekje',
];

async function catchReports(page: Page): Promise<readonly string[]> {
    const reports: string[] = [];
    await page.route(`**${REPORTS_ADDRESS}`, async (route) => {
        reports.push(
            `${route.request().url()}\n${route.request().postData() ?? ''}`,
        );
        await route.fulfill({ json: {} });
    });
    return reports;
}

async function switchReportsOn(page: Page): Promise<void> {
    const settings = JSON.stringify({
        browserDsn: `${REPORTS.replace('//', '//invented@')}/1`,
        browserTraces: 0,
        commit: null,
        environment: 'test',
        errorReplays: 0,
        sessionReplays: 0,
    }).replaceAll('"', '&quot;');
    await page.route('**/contact/', async (route) => {
        const response = await route.fetch();
        const html = await response.text();
        await route.fulfill({
            body: html.replace(
                '<head>',
                `<head><meta name="${REPORT_SETTINGS_MARK}" content="${settings}">`,
            ),
            response,
        });
    });
}

test('8 an error report holds nothing of the customer', async ({ page }) => {
    const reports = await catchReports(page);
    await switchReportsOn(page);
    await page.goto('/contact/');
    await page.context().addCookies([
        {
            name: 'invented',
            url: new URL('/', page.url()).href,
            value: 'verzonnen-koekje',
        },
    ]);
    await page.getByLabel('Naam').first().fill(TYPED.name);
    await page.getByLabel('E-mailadres').first().fill(TYPED.email);
    await page.getByLabel('Bericht').first().fill(TYPED.phone);
    await page.evaluate((typed) => {
        setTimeout(() => {
            throw new TypeError(
                `Invented fault for ${typed.email}, ${typed.phone} at ${typed.link}`,
            );
        }, 0);
    }, TYPED);
    await expect.poll(() => reports.join('\n')).toContain('TypeError');
    for (const secret of NEVER_IN_A_REPORT) {
        expect(reports.join('\n')).not.toContain(secret);
    }
});

test('without the settings of error reports nothing is sent', async ({
    page,
}) => {
    const reports = await catchReports(page);
    await page.goto('/contact/');
    await expect(
        page.locator(`meta[name="${REPORT_SETTINGS_MARK}"]`),
    ).toHaveCount(0);
    await page.evaluate(() => {
        setTimeout(() => {
            throw new TypeError('Invented fault');
        }, 0);
    });
    await page.goto('/over-ons/');
    expect(reports).toEqual([]);
});
