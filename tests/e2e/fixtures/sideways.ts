import { expect, type Page } from '@playwright/test';

const MOST_NAMED = 5;
const NAMED_LETTERS = 120;

function partsThatStickOut(page: Page): Promise<string[]> {
    return page.evaluate(
        ({ letters, most }) => {
            const { clientWidth, scrollWidth } = document.documentElement;
            if (scrollWidth <= clientWidth) {
                return [];
            }
            const names = [...document.body.querySelectorAll('*')]
                .filter((part) => {
                    const { left, right, width } = part.getBoundingClientRect();
                    return width > 0 && (left < 0 || right > clientWidth);
                })
                .map((part) => part.outerHTML.slice(0, letters));
            return [
                `${scrollWidth - clientWidth} pixels too wide`,
                ...names.slice(0, most),
            ];
        },
        { letters: NAMED_LETTERS, most: MOST_NAMED },
    );
}

export async function expectNothingSideways(
    page: Page,
    where = page.url(),
): Promise<void> {
    await expect
        .configure({ soft: true })
        .poll(() => partsThatStickOut(page), {
            message: `nothing sticks out sideways on ${where}`,
        })
        .toEqual([]);
}
