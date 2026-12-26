import { TELEGRAM_MODULE } from '../../../modules/telegram/index.ts';
import type { TelegramService } from '../../../modules/telegram/service.ts';
import { forgetCard } from '../../telegram/forget-card.ts';
import {
    done,
    nothingToExport,
    type PersonSource,
    PersonSourceName,
} from './source.ts';

export const telegram: PersonSource = {
    erase: async (scope, { orderIds }) => {
        const cards = await scope
            .resolve<TelegramService>(TELEGRAM_MODULE)
            .listTelegramCards(
                { order_id: [...orderIds] },
                { select: ['id', 'order_id'], take: null },
            );
        for (const orderId of new Set(cards.map((card) => card.order_id))) {
            await forgetCard(scope).run({ input: { orderId } });
        }
        return done(cards.length);
    },
    export: nothingToExport,
    name: PersonSourceName.Telegram,
    tables: ['telegram_card'],
};
