import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import * as z from 'zod';

import type { PageLink } from '~/components/page/arrow-link';
import type { ContentValues } from '~/server/content';
import { readMenu } from '~/server/shop';
import { Words } from '~/views/parts/block-values';

const Values = z.object({
    article: z
        .object({ address: z.string().nullable(), name: z.string() })
        .nullable(),
    portions: z.array(
        z.object({ advice: Words, dish: z.string().nullable(), name: Words }),
    ),
    title: Words,
});

export interface Portion {
    readonly advice: string;
    readonly dishId: string;
    readonly name: string;
    readonly photo: Photo;
}

export interface PortionsView {
    readonly article: PageLink | null;
    readonly portions: readonly Portion[];
    readonly title: string;
}

export async function readPortions(
    part: ContentValues | null,
): Promise<PortionsView | null> {
    if (part === null) {
        return null;
    }
    const { article, portions: rows, title } = Values.parse(part);
    const menu = rows.length === 0 ? null : await readMenu();
    if (menu === null || isProblem(menu)) {
        return null;
    }
    const portions = rows.flatMap(({ advice, dish: dishId, name }) => {
        const photo = menu.dishes.find(({ id }) => id === dishId)?.photo;
        return dishId && photo ? [{ advice, dishId, name, photo }] : [];
    });
    return portions.length === 0
        ? null
        : {
              article: article?.address
                  ? { title: article.name, url: article.address }
                  : null,
              portions,
              title,
          };
}
