import { MedusaService } from '@medusajs/framework/utils';

import { removeFunctions } from '~/lib/remove-functions';

import { CatalogueVersion } from './models/catalogue-version';
import { DishDetails } from './models/dish-details';
import { DishTerm } from './models/dish-term';
import { LocalAddress } from './models/local-address';
import { PriceChange } from './models/price-change';

const GeneratedService = MedusaService({
    CatalogueVersion,
    DishDetails,
    DishTerm,
    LocalAddress,
    PriceChange,
});

const PRICE_CHANGE_EDITS = [
    'updatePriceChanges',
    'softDeletePriceChanges',
    'restorePriceChanges',
] as const;

removeFunctions(GeneratedService, PRICE_CHANGE_EDITS);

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
