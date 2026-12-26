import { ModuleProvider, Modules } from '@medusajs/framework/utils';

import { GoogleSignInService } from './service.ts';

export default ModuleProvider(Modules.AUTH, {
    services: [GoogleSignInService],
});
