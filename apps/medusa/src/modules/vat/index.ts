import { ModuleProvider, Modules } from '@medusajs/framework/utils';

import { VatService } from './service';

export default ModuleProvider(Modules.TAX, { services: [VatService] });
