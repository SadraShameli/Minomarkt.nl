import * as z from 'zod';

import { DrawingName } from '~/components/drawings/names';

import { LinkValue, Words } from './block-values';

export const FactValues = z.array(
    z.object({
        description: Words,
        drawing: z.enum(DrawingName).nullable(),
        id: z.string(),
        label: Words,
        link: LinkValue.optional(),
    }),
);

export type Fact = z.output<typeof FactValues>[number];
