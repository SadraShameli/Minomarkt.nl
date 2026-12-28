import * as z from 'zod';

import { DrawingName } from '~/components/drawings/names';

import { Words } from './block-values';

export const FactValues = z.array(
    z.object({
        description: Words,
        drawing: z.enum(DrawingName).nullable(),
        id: z.string(),
        label: Words,
    }),
);

export type Fact = z.output<typeof FactValues>[number];
