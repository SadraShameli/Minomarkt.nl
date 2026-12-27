import { Photo } from '@minomarkt/shared/shapes/catalogue';
import * as z from 'zod';

import { Words } from '~/views/parts/block-values';
import { Section } from '~/views/parts/section';
import type { BlockProps } from '~/views/types';

const Values = z.object({
    photos: z.array(Photo),
    text: Words,
    title: Words,
});

export function PhotoGallery({ block }: BlockProps) {
    return <Section {...Values.parse(block)} />;
}
