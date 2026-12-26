import * as z from 'zod';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { actionsOf } from '~/views/parts/actions';
import {
    LinkValue,
    PhotoValue,
    TextValue,
    Words,
} from '~/views/parts/block-values';
import { Facts, FactValues } from '~/views/parts/facts';
import { Section } from '~/views/parts/section';
import type { BlockProps } from '~/views/types';

const Values = z.object({
    button: LinkValue,
    facts: FactValues,
    photo: PhotoValue,
    text: TextValue,
    title: Words,
});

export function SplitContent({ block }: BlockProps) {
    const { button, facts, photo, text, title } = Values.parse(block);

    return (
        <Section
            actions={actionsOf([button])}
            photos={photo === null ? [] : [photo]}
            text={text}
            title={title}
        >
            {facts.length > 0 && (
                <Facts
                    facts={facts}
                    item={
                        <Enter effect={EntranceEffect.Pop} render={<li />} />
                    }
                />
            )}
        </Section>
    );
}
