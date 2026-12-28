import { Id } from '@minomarkt/shared/shapes/basics';
import * as z from 'zod';

import { ShownList } from '~/features/account/list/shown-list';
import { ShownDish } from '~/features/menu/shown-dish';

export const ShownSaved = z.object({
    dishes: z.array(ShownDish),
    dishIds: z.array(Id),
    list: ShownList,
});
export type ShownSaved = z.infer<typeof ShownSaved>;
