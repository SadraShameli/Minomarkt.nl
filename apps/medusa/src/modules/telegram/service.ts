import type { EntityManager } from '@medusajs/framework/mikro-orm/postgresql';
import type { Context } from '@medusajs/framework/types';
import {
    generateEntityId,
    InjectTransactionManager,
    MedusaContext,
    MedusaService,
} from '@medusajs/framework/utils';

import { TelegramCard } from './models/telegram-card';
import { TelegramChat } from './models/telegram-chat';
import { TelegramSession } from './models/telegram-session';
import { TelegramUpdate } from './models/telegram-update';

export interface NewUpdate {
    readonly bot: string;
    readonly content: Readonly<Record<string, unknown>>;
    readonly number: number;
    readonly receivedAt: Date;
}

export class TelegramService extends MedusaService({
    TelegramChat,
    TelegramCard,
    TelegramSession,
    TelegramUpdate,
}) {
    @InjectTransactionManager()
    async addUpdate(
        { bot, content, number, receivedAt }: NewUpdate,
        @MedusaContext() context: Context<EntityManager> = {},
    ): Promise<string | null> {
        const added = await context.transactionManager?.execute<
            { id: string }[]
        >(
            `insert into "telegram_update" (
                "id", "bot", "number", "content", "received_at"
            ) values (?, ?, ?, ?::jsonb, ?)
            on conflict do nothing
            returning "id"`,
            [
                generateEntityId('', 'tgupd'),
                bot,
                number,
                JSON.stringify(content),
                receivedAt,
            ],
        );
        return added?.[0]?.id ?? null;
    }
}
