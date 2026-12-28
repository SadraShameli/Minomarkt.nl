import 'server-only';

import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { getTranslations } from 'next-intl/server';

import { clearLabel, emptyAdvice } from '~/features/account/list/list-words';
import { readMenu, readSavedDishes } from '~/server/shop';

import {
    savedListAddress,
    savedListOf,
    type SavedQuestion,
} from './saved-list';
import type { ShownSaved } from './shown-saved';

export async function readShownSaved(
    asked: SavedQuestion,
): Promise<Refusal | ShownSaved> {
    const [menu, saved, common, t] = await Promise.all([
        readMenu(),
        readSavedDishes(),
        getTranslations('common'),
        getTranslations('account'),
    ]);
    if (isProblem(saved)) {
        return saved;
    }
    if (isProblem(menu)) {
        return menu;
    }
    const { dishIds } = saved;
    const { choices, dishes, isEmpty, pages, question, total } = savedListOf(
        t,
        menu,
        dishIds,
        asked,
    );

    return {
        dishes: [...dishes],
        dishIds,
        list: {
            advice: emptyAdvice(t, question),
            choices: [...choices],
            clearLabel: clearLabel(common, question),
            count: common('count.dishes', { count: total }),
            hasNone: isEmpty,
            isFiltered: question.kind !== '' || question.word !== '',
            page: question.page,
            pageAddresses: Array.from({ length: pages }, (_, place) =>
                savedListAddress({ ...question, page: place + 1 }),
            ),
            word: question.word,
        },
    };
}
