import { ModuleProvider, Modules } from '@medusajs/framework/utils';

import { TelegramChatService } from './service.ts';

export default ModuleProvider(Modules.NOTIFICATION, {
    services: [TelegramChatService],
});
