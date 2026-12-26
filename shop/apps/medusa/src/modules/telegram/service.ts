import { MedusaService } from '@medusajs/framework/utils';
import { TelegramCard } from './models/telegram-card';
import { TelegramChat } from './models/telegram-chat';
import { TelegramSession } from './models/telegram-session';
import { TelegramUpdate } from './models/telegram-update';

export class TelegramService extends MedusaService({
    TelegramChat,
    TelegramCard,
    TelegramSession,
    TelegramUpdate,
}) {}
