import type { MedusaContainer } from '@medusajs/framework/types';
import type { MessagesWay } from '@minomarkt/shared/shapes/order';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';

import { isSmsOn } from '~/modules/system/settings/services-on';

import type { Contact } from './channels';
import { isMonthFull } from './mail-month';
import { readUsable } from './person-message';

export async function readMessagesWay(
    scope: MedusaContainer,
    contact: Contact,
): Promise<MessagesWay> {
    const { email, phone } = await readUsable(scope, contact);
    if (email !== null && !(await isMonthFull(scope))) {
        return MessageChannel.Email;
    }
    return phone !== null && (await isSmsOn()) ? MessageChannel.Sms : null;
}
