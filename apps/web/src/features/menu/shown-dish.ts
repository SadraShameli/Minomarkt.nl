import { DishCard } from '@minomarkt/shared/shapes/catalogue';
import { Term } from '@minomarkt/shared/shapes/choices';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import * as z from 'zod';

export const ShownTerm = Term.pick({ id: true, kind: true, name: true });

export const ShownDish = DishCard.omit({
    categoryIds: true,
    hiddenFromList: true,
    onePerOrder: true,
    position: true,
    rating: true,
}).extend({
    terms: z
        .array(ShownTerm)
        .transform((terms) =>
            terms.filter(({ kind }) => kind === TermKind.Allergen),
        ),
});
export type ShownDish = z.infer<typeof ShownDish>;
