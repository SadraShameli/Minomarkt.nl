import * as z from 'zod';

import type { PageAction } from '~/components/page/page-actions';
import type { PhotoView } from '~/content/utilities/photo-from-media';
import type { ContentBlock } from '~/server/content-view';
import type { PageContent } from '~/views/types';

import { actionsOf } from './actions';
import { LinkValue, PhotoValue, Words } from './block-values';

const HeroValues = z.object({
    buttons: z.array(z.object({ button: LinkValue })),
    photo: PhotoValue,
    text: Words,
    title: Words,
});

export interface OpeningWords {
    readonly actions: readonly PageAction[];
    readonly photo: PhotoView | null;
    readonly text: string;
    readonly title: string;
}

export function openingOf(
    hero: ContentBlock | null,
    page: Pick<PageContent, 'title'>,
): OpeningWords {
    if (hero === null) {
        return { actions: [], photo: null, text: '', title: page.title };
    }
    const { buttons, photo, text, title } = HeroValues.parse(hero);
    return {
        actions: actionsOf(buttons.map(({ button }) => button)),
        photo,
        text,
        title: title || page.title,
    };
}
