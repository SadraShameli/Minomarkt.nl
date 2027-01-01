import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';

import { type LineWords, readSavedCart } from '~/workflows/cart/read-cart';
import { linesInLanguage } from '~/workflows/menu/names-in-language';

interface CartInLanguage {
    readonly cartId: string;
    readonly language: Locale;
}

interface WordsOfLine {
    readonly lineId: string;
    readonly words: LineWords | null;
}

async function writeWords(
    scope: MedusaContainer,
    lines: readonly WordsOfLine[],
): Promise<void> {
    await scope.resolve(Modules.CART).updateLineItems(
        lines.map(({ lineId, words }) => ({
            data: { metadata: { words } },
            selector: { id: lineId },
        })),
    );
}

export const saveShownWords = createStep(
    'save-shown-words',
    async ({ cartId, language }: CartInLanguage, { container }) => {
        if (language === DEFAULT_LOCALE) {
            return new StepResponse<undefined, string[]>(undefined, []);
        }
        const { lines } = await readSavedCart(container, cartId);
        const words = await linesInLanguage(container, language, lines);
        const lineIds = lines.map(({ id }) => id);
        await writeWords(
            container,
            lineIds.map((lineId, place) => ({
                lineId,
                words: words[place] ?? null,
            })),
        );
        return new StepResponse<undefined, string[]>(undefined, lineIds);
    },
    async (lineIds, { container }) => {
        if (lineIds && lineIds.length > 0) {
            await writeWords(
                container,
                lineIds.map((lineId) => ({ lineId, words: null })),
            );
        }
    },
);
