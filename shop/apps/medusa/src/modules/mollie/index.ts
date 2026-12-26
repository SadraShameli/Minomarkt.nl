import { ModuleProvider, Modules } from '@medusajs/framework/utils';

import { MollieProvider } from './provider.ts';

export const MOLLIE_PROVIDER_ID = `pp_${MollieProvider.identifier}`;

export default ModuleProvider(Modules.PAYMENT, {
    services: [MollieProvider],
});
