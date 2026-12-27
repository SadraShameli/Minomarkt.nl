import { test } from '@playwright/test';

import { walkWithTab } from '../fixtures/accessibility.ts';
import { chooseBefore, NOTHING } from '../measuring/visit.ts';
import { OPENED } from './opened.ts';

test.use({ contextOptions: { reducedMotion: 'reduce' }, trace: 'off' });

for (const [name, open] of Object.entries(OPENED)) {
    test(`${name} can be walked with Tab when it is open`, async ({
        context,
        page,
    }) => {
        test.slow();
        await chooseBefore(context, NOTHING);
        await open(page);
        await walkWithTab(page);
    });
}
