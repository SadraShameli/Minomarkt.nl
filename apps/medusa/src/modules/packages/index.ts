import { Module } from '@medusajs/framework/utils';

import { PackagesService } from './service';

export const PACKAGES_MODULE = 'packages';

export default Module(PACKAGES_MODULE, { service: PackagesService });
