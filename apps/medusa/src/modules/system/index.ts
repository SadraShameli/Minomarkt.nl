import { Module } from '@medusajs/framework/utils';

import watchConnections from './loaders/watch-connections';
import { SystemService } from './service';

export const SYSTEM_MODULE = 'system';

export default Module(SYSTEM_MODULE, {
    loaders: [watchConnections],
    service: SystemService,
});
