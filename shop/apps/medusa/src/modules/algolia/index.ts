import { ModuleProvider, Modules } from '@medusajs/framework/utils';

import { AlgoliaService } from './service.ts';

export default ModuleProvider(Modules.SEARCH, { services: [AlgoliaService] });
