import { Id } from '@minomarkt/shared/shapes/basics';
import { Photo } from '@minomarkt/shared/shapes/catalogue';
import * as z from 'zod';

import { DrawingName } from '~/components/drawings/names';
import { PackageCardFacts } from '~/features/menu/package-card-facts';
import { ShownDish } from '~/features/menu/shown-dish';
import { Parameter } from '~/lib/parameters';
import { askSite } from '~/lib/query/ask-site';
import { apiRoutes } from '~/lib/routes';

export const SearchResults = z.object({
    articles: z.array(
        z.object({
            address: z.string(),
            date: z.string(),
            id: Id,
            photo: Photo.nullable(),
            readingMinutes: z.int(),
            summary: z.string(),
            title: z.string(),
        }),
    ),
    dishes: z.array(
        z.object({ category: z.string().optional(), dish: ShownDish }),
    ),
    drawing: z.enum(DrawingName),
    packages: z.array(PackageCardFacts),
    pages: z.array(
        z.object({
            address: z.string(),
            excerpt: z.string(),
            id: Id,
            title: z.string(),
        }),
    ),
});
export type SearchResults = z.infer<typeof SearchResults>;

export function askSearchResults(
    word: string,
    signal: AbortSignal,
): Promise<SearchResults> {
    const question = new URLSearchParams({ [Parameter.Word]: word });
    return askSite(
        `${apiRoutes.searchResults}?${question}`,
        SearchResults,
        signal,
    );
}
