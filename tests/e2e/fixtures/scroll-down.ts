import type { Page } from '@playwright/test';

export async function scrollDown(page: Page): Promise<void> {
    await page.evaluate(async () => {
        const frame = () =>
            new Promise((resolve) => {
                requestAnimationFrame(resolve);
            });
        for (
            let top = 0;
            top < document.documentElement.scrollHeight;
            top += innerHeight / 2
        ) {
            scrollTo({ behavior: 'instant', top });
            await frame();
        }
        scrollTo({ behavior: 'instant', top: 0 });
        await frame();
    });
}
