import { ModuleProvider, Modules } from '@medusajs/framework/utils';

import { AlgoliaService } from './service';

export default ModuleProvider(Modules.SEARCH, { services: [AlgoliaService] });
