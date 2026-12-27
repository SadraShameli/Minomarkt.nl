import { ModuleProvider, Modules } from '@medusajs/framework/utils';

import { SignInLinkService } from './service.ts';

export default ModuleProvider(Modules.AUTH, {
    services: [SignInLinkService],
});
