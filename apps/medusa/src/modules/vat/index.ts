import { ModuleProvider, Modules } from '@medusajs/framework/utils';

import { VatService } from './service.ts';

export default ModuleProvider(Modules.TAX, { services: [VatService] });
