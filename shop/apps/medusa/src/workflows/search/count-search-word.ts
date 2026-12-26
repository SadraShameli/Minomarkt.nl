import type { MedusaContainer } from '@medusajs/framework/types';
import { dayOf } from '@minomarkt/shared/dates';
import { cleanPhone } from '@minomarkt/shared/phone';
import type { SearchWordInput } from '@minomarkt/shared/shapes/search';

import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';

const LONG_NUMBER = /(?:\d[\s().+/-]*){7}/;

function isPersonal(words: string): boolean {
    return (
        words.includes('@') ||
        LONG_NUMBER.test(words) ||
        cleanPhone(words) !== null
    );
}

export async function countSearchWord(
    scope: MedusaContainer,
    { results, word }: SearchWordInput,
): Promise<void> {
    const words = word.toLowerCase().split(/\s+/).join(' ');
    if (!isPersonal(words)) {
        await scope
            .resolve<SystemService>(SYSTEM_MODULE)
            .countSearchWord({ day: dayOf(new Date()), results, words });
    }
}
