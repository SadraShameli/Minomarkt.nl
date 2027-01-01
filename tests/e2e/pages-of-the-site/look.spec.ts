import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures/shop.ts';
import { readAllPages } from './page-addresses.ts';

const SCREENS = [
    { height: 844, width: 390 },
    { height: 900, width: 1280 },
] as const;

const LONGEST_MS = 900_000;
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
                photo.dataset.near = '';
                await photo.decode().catch(() => undefined);
            }),
        ),
    );
}

test.use({ contextOptions: { reducedMotion: 'reduce' } });

for (const { height, width } of SCREENS) {
    test.describe(`at ${width} pixels`, () => {
        test.use({ viewport: { height, width } });

        test('a picture of a page of every kind', async ({
            page,
            pages,
        }, about) => {
            test.skip(about.project.name !== ONE_BROWSER);
            test.setTimeout(LONGEST_MS);
            for (const { address, name } of await readAllPages(pages)) {
                await page.goto(address);
                await expect(
                    page.getByRole('heading', { level: 1 }),
                ).toHaveCount(1);
                await loadPhotos(page);
                const file = fileOf(name, width);
                const path = about.outputPath(file);
                await page.screenshot({ fullPage: true, path });
                await about.attach(file, { contentType: 'image/png', path });
            }
        });
    });
}
