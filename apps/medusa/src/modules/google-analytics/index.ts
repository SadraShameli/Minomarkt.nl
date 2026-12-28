import { ModuleProvider, Modules } from '@medusajs/framework/utils';

import { GoogleAnalyticsProvider } from './service';

export default ModuleProvider(Modules.ANALYTICS, {
    services: [GoogleAnalyticsProvider],
});
