import { MedusaService } from '@medusajs/framework/utils';

import { CatalogueVersion } from './models/catalogue-version.ts';
import { DishDetails } from './models/dish-details.ts';
import { DishTerm } from './models/dish-term.ts';
import { PriceChange } from './models/price-change.ts';

const GeneratedService = MedusaService({
    CatalogueVersion,
    DishDetails,
    DishTerm,
    PriceChange,
});

const PRICE_CHANGE_EDITS = [
    'updatePriceChanges',
    'deletePriceChanges',
    'softDeletePriceChanges',
    'restorePriceChanges',
] as const;

for (const name of PRICE_CHANGE_EDITS) {
    Reflect.deleteProperty(GeneratedService.prototype, name);
}

type KeptFunctions = Omit<
    InstanceType<typeof GeneratedService>,
    (typeof PRICE_CHANGE_EDITS)[number]
>;

const ServiceWithoutPriceEdits = GeneratedService as Pick<
    typeof GeneratedService,
    '$modelObjects'
> &
    (new (
        ...args: ConstructorParameters<typeof GeneratedService>
    ) => KeptFunctions);

export class DishService extends ServiceWithoutPriceEdits {}
