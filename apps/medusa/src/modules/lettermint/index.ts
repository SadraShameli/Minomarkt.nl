import { ModuleProvider, Modules } from '@medusajs/framework/utils';

import { LettermintService } from './service';

export default ModuleProvider(Modules.NOTIFICATION, {
    services: [LettermintService],
});
