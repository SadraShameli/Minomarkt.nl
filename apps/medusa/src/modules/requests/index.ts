import { Module } from '@medusajs/framework/utils';

import { RequestsService } from './service';

export const REQUESTS_MODULE = 'requests';

export default Module(REQUESTS_MODULE, { service: RequestsService });
