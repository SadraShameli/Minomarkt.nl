import * as z from 'zod';

import { actionsOf } from '~/views/parts/actions';
import { LinkValue, PhotoValue, Words } from '~/views/parts/block-values';
import { Section } from '~/views/parts/section';
import type { BlockProps } from '~/views/types';

const Values = z.object({
    items: z.array(z.object({ link: LinkValue, photo: PhotoValue })),
    text: Words,
    title: Words,
});

export function ImageGrid({ block }: BlockProps) {
    const { items, text, title } = Values.parse(block);

    return (
        <Section
            actions={actionsOf(items.map(({ link }) => link))}
            photos={items
                .map(({ photo }) => photo)
                .filter((photo) => photo !== null)}
            text={text}
            title={title}
        />
    );
}
