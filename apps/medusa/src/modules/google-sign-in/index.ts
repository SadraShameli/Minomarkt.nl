import { ModuleProvider, Modules } from '@medusajs/framework/utils';

import { GoogleSignInService } from './service';

export default ModuleProvider(Modules.AUTH, {
    services: [GoogleSignInService],
});
