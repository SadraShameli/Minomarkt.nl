import { MedusaService } from '@medusajs/framework/utils';

import { PackageDetails } from './models/package-details';
import { PackageItem } from './models/package-item';

export class PackagesService extends MedusaService({
    PackageDetails,
    PackageItem,
}) {}
