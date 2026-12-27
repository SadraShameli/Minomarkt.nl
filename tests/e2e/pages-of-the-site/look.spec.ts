import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures/shop.ts';
import {
    PAGES_OF_VISITORS,
    PAGES_WITH_OTHER_ANSWER,
    PUBLIC_PAGES,
} from './page-addresses.ts';

const SCREENS = [
    { height: 844, width: 390 },
    { height: 900, width: 1280 },
] as const;

const ONE_BROWSER = 'computer chromium';

function fileOf(name: string, width: number): string {
    const plain = name.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-');
    return `${plain}-${width}.png`;
}

async function loadPhotos(page: Page): Promise<void> {
    await page.locator('img').evaluateAll((images) =>
        Promise.all(
            images.map(async (image) => {
                const photo = image as HTMLImageElement;
                photo.loading = 'eager';
                await photo.decode().catch(() => undefined);
            }),
        ),
    );
}

test.use({ contextOptions: { reducedMotion: 'reduce' } });

for (const { height, width } of SCREENS) {
    test.describe(`at ${width} pixels`, () => {
        test.use({ viewport: { height, width } });

        for (const { address, name } of [
            ...PUBLIC_PAGES,
            ...PAGES_OF_VISITORS,
            ...PAGES_WITH_OTHER_ANSWER,
        ]) {
            test(`a picture of ${name}`, async ({ page }, about) => {
                test.skip(about.project.name !== ONE_BROWSER);
                await page.goto(address);
                await expect(
                    page.getByRole('heading', { level: 1 }),
                ).toHaveCount(1);
                await loadPhotos(page);
                const file = fileOf(name, width);
                const path = about.outputPath(file);
                await page.screenshot({ fullPage: true, path });
                await about.attach(file, { contentType: 'image/png', path });
            });
        }
    });
}
