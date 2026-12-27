'use server';

import type { Id } from '@minomarkt/shared/shapes/basics';
import { ListGroup } from '@minomarkt/shared/shapes/search';
import * as z from 'zod';

import { searchSite } from '~/features/search/server';

import { cleanWord } from '~/features/menu/catalogue/selection';

const Word = z.string().transform(cleanWord).pipe(z.string().min(1));

export async function searchCard(asked: string): Promise<Id[] | null> {
    const word = Word.safeParse(asked);
    if (!word.success) {
        return [];
    }
    const found = await searchSite(word.data, [ListGroup.Dishes]);
    return found && [...found.dishIds];
}
