import { expect, type Page } from '@playwright/test';

declare global {
    interface Window {
        e2eScrollbars?: Set<string>;
    }
}

export class Scrollbars {
    public constructor(private readonly page: Page) {}

    public async watch(): Promise<void> {
        await this.page.evaluate(() => {
            const seen = (window.e2eScrollbars = new Set<string>());
            const look = (): void => {
                for (const element of document.querySelectorAll<HTMLElement>(
                    '.modal.show, .modal.show *',
                )) {
                    const { overflowX, scrollbarWidth, visibility } =
                        getComputedStyle(element);
                    if (
                        (overflowX === 'auto' || overflowX === 'scroll') &&
                        scrollbarWidth !== 'none' &&
                        visibility === 'visible' &&
                        element.offsetWidth > 0 &&
                        element.scrollWidth > element.clientWidth
                    ) {
                        seen.add(
                            `${element.classList[0] ?? element.tagName} is ${element.scrollWidth - element.clientWidth}px too wide`,
                        );
                    }
                }
                requestAnimationFrame(look);
            };
            look();
        });
    }

    public async sawNone(): Promise<void> {
        const seen = await this.page.evaluate(() => [
            ...(window.e2eScrollbars ?? ['nobody was watching']),
        ]);
        expect(seen, 'no horizontal scrollbar appeared').toEqual([]);
    }
}
