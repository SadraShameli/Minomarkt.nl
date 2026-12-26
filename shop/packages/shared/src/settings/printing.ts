import * as z from 'zod';

import { Id } from '../shapes/basics.ts';
import { PaperLayout } from '../values/order.ts';

export const PrintingSettings = z
    .object({
        paper: z.enum(PaperLayout).default(PaperLayout.Thermal),
        stationId: Id.nullable().default(null),
        automaticRelease: z.boolean().default(false),
    })
    .refine(
        ({ automaticRelease, stationId }) =>
            !automaticRelease || stationId !== null,
        { path: ['automaticRelease'] },
    );

export type PrintingSettings = z.infer<typeof PrintingSettings>;
