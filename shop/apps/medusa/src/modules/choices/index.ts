import { Module } from '@medusajs/framework/utils';

import { ChoicesService } from './service.ts';

export const CHOICES_MODULE = 'choices';

export default Module(CHOICES_MODULE, { service: ChoicesService });
