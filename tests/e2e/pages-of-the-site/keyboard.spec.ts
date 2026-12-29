import { walkWithTab } from '../fixtures/accessibility.ts';
import { loadLateFields } from '../fixtures/ready.ts';
import { scrollDown } from '../fixtures/scroll-down.ts';
import { test } from '../fixtures/shop.ts';
import { readKindsOfPage } from '../languages/in-language.ts';
import { chooseBefore, NOTHING } from '../measuring/visit.ts';

const LONGEST_MS = 900_000;

test.use({ contextOptions: { reducedMotion: 'reduce' }, trace: 'off' });

test('a page of every kind can be walked with Tab', async ({
    context,
    menu,
    page,
    pages,
}) => {
    test.setTimeout(LONGEST_MS);
    await chooseBefore(context, NOTHING);
    for (const { address, name } of await readKindsOfPage(menu, pages)) {
        await test.step(name, async () => {
            await page.goto(address);
            await scrollDown(page);
            await loadLateFields(page);
            await walkWithTab(page);
        });
    }
});
