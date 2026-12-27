import { defineLink } from '@medusajs/framework/utils';
import OrderModule from '@medusajs/medusa/order';

import TelegramModule from '../modules/telegram/index.ts';

defineLink(
    {
        linkable: TelegramModule.linkable.telegramCard,
        field: 'order_id',
    },
    {
        linkable: OrderModule.linkable.order,
    },
    { readOnly: true },
);

defineLink(
    {
        linkable: OrderModule.linkable.order,
        field: 'id',
        isList: true,
    },
    {
        ...TelegramModule.linkable.telegramCard.id,
        primaryKey: 'order_id',
    },
    { readOnly: true },
);
