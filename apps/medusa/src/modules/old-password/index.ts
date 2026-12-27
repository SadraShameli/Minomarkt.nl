import { ModuleProvider, Modules } from '@medusajs/framework/utils';

import { OldPasswordService } from './service.ts';

export default ModuleProvider(Modules.AUTH, {
    services: [OldPasswordService],
});
