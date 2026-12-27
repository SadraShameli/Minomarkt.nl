import { MedusaService } from '@medusajs/framework/utils';

import { PackageDetails } from './models/package-details.ts';
import { PackageItem } from './models/package-item.ts';

export class PackagesService extends MedusaService({
    PackageDetails,
    PackageItem,
}) {}
