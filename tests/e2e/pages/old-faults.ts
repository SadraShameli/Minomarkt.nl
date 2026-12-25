import type { Page } from '@playwright/test';

const WINDOW_SCROLLER = '.mino-window__main';

export class OldFaults {
    public constructor(private readonly page: Page) {}

    public async barIsHidden(): Promise<void> {
        await this.page.addStyleTag({
            content:
                '[data-mino-order-bar] { opacity: 0 !important; visibility: hidden !important; }',
        });
    }

    public async barLeavesAfter(milliseconds: number): Promise<void> {
        await this.page.evaluate((delay) => {
            window.setTimeout(() => {
                document
                    .querySelector('[data-mino-order-bar]')
                    ?.classList.add('mino-order-bar--hidden');
            }, delay);
        }, milliseconds);
    }

    public async barLeavesHalfway(): Promise<void> {
        await this.page.addStyleTag({
            content:
                '.e2e-halfway [data-mino-order-bar] { opacity: 0 !important; visibility: hidden !important; }',
        });
        await this.page.evaluate(() => {
            window.addEventListener('scroll', () => {
                document.documentElement.classList.toggle(
                    'e2e-halfway',
                    scrollY > innerHeight,
                );
            });
        });
    }

    public async barLooksAtEveryStop(): Promise<void> {
        await this.page.evaluate(() => {
            const bar = document.querySelector<HTMLElement>(
                '[data-mino-order-bar]',
            );
            let rest = 0;
            window.addEventListener('scroll', () => {
                window.clearTimeout(rest);
                rest = window.setTimeout(() => {
                    bar?.toggleAttribute('inert');
                }, 150);
            });
        });
    }

    public async barKeepsFocusWhileSwiping(): Promise<void> {
        await this.page.addInitScript(() => {
            window.addEventListener(
                'touchmove',
                (event) => event.stopImmediatePropagation(),
                { capture: true },
            );
        });
    }

    public async messageStartsBehindTheBar(): Promise<void> {
        await this.page.evaluate(() => {
            const region =
                document.querySelector<HTMLElement>('[data-mino-toasts]');
            if (!region) {
                return;
            }
            region.style.translate = '0 80px';
            const watch = new MutationObserver(() => {
                if (region.querySelector('[data-mino-toasts-stack] > *')) {
                    watch.disconnect();
                    window.setTimeout(() => {
                        region.style.translate = '';
                    }, 400);
                }
            });
            watch.observe(region, { childList: true, subtree: true });
        });
    }

    public async windowScrollsSideways(): Promise<void> {
        await this.page.addStyleTag({
            content: `${WINDOW_SCROLLER} { overflow: auto !important; }`,
        });
    }

    public async choicesAreForgotten(): Promise<void> {
        await this.page.addInitScript(() => {
            sessionStorage.removeItem('mino-checkout');
        });
    }

    public async cardFieldsVanish(): Promise<void> {
        await this.page.addStyleTag({
            content:
                '.mino-choice:not(:has(> :checked)) > .payment_box { display: none !important; }',
        });
        await this.page.evaluate(() => {
            document.documentElement.style.overflowAnchor = 'none';
            window.scrollBy = () => undefined;
        });
    }

    public async cartTotalIsWrong(): Promise<void> {
        await this.page.evaluate(() => {
            const total = document.querySelector(
                '[data-mino-summary="cart"] [data-mino-cart-total]',
            );
            if (total) {
                total.textContent = '€ 1,23';
            }
        });
    }

    public async extrasAreFree(): Promise<void> {
        await this.page.evaluate(() => {
            document
                .querySelectorAll<HTMLElement>(
                    '.modal.show [data-mino-price-delta]',
                )
                .forEach((option) => {
                    option.dataset.minoPriceDelta = '0';
                });
        });
    }
}
