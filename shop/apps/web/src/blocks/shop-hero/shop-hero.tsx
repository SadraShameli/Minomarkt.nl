import * as z from 'zod';

import { actionsOf } from '~/views/parts/actions';
import { LinkValue, PhotoValue, Words } from '~/views/parts/block-values';
import { Section } from '~/views/parts/section';
import type { BlockProps } from '~/views/types';

const Values = z.object({
    buttons: z.array(z.object({ button: LinkValue })),
    eyebrow: Words,
    photo: PhotoValue,
    text: Words,
    title: Words,
});

export function ShopHero({ block }: BlockProps) {
    const { buttons, eyebrow, photo, text, title } = Values.parse(block);

    return (
        <Section
            actions={actionsOf(buttons.map(({ button }) => button))}
            lines={eyebrow === '' ? [] : [eyebrow]}
            photos={photo === null ? [] : [photo]}
            text={text}
            title={title}
        />
    );
}
