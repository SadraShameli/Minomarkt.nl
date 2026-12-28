import { Module } from '@medusajs/framework/utils';

import { SystemService } from './service';

export const SYSTEM_MODULE = 'system';

export default Module(SYSTEM_MODULE, { service: SystemService });
