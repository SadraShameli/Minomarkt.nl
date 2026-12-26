import type { ConversationFlavor } from '@grammyjs/conversations';
import type { MedusaContainer } from '@medusajs/framework/types';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import type { Context } from 'grammy';

import type { Asked } from './access.ts';

export type ShopContext = ConversationFlavor<Context> & {
    shop: {
        readonly asked: Asked;
        readonly bot: string;
        readonly person: StaffPerson;
        readonly scope: MedusaContainer;
    };
};
