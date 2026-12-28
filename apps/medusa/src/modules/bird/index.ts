import { ModuleProvider, Modules } from '@medusajs/framework/utils';

import { BirdService } from './service';

export default ModuleProvider(Modules.NOTIFICATION, {
    services: [BirdService],
});
