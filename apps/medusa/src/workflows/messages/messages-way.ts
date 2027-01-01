import type { MedusaContainer } from '@medusajs/framework/types';
import type { MessagesWay } from '@minomarkt/shared/shapes/order';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';

import { isSmsOn } from '~/modules/system/settings/services-on';

import type { Contact } from './channels';
import { isMonthFull } from './mail-month';
import { readUsableOfAll } from './person-message';

export async function readMessagesWays(
    scope: MedusaContainer,
    contacts: readonly Contact[],
): Promise<MessagesWay[]> {
    const usable = await readUsableOfAll(scope, contacts);
    const canMail =
        usable.some(({ email }) => email !== null) &&
        !(await isMonthFull(scope));
    const isMailed = ({ email }: (typeof usable)[number]) =>
        canMail && email !== null;
    const canText =
        usable.some((one) => one.phone !== null && !isMailed(one)) &&
        (await isSmsOn());
    return usable.map((one) => {
        if (isMailed(one)) {
            return MessageChannel.Email;
        }
        return canText && one.phone !== null ? MessageChannel.Sms : null;
    });
}

export async function readMessagesWay(
    scope: MedusaContainer,
    contact: Contact,
): Promise<MessagesWay> {
    const [way = null] = await readMessagesWays(scope, [contact]);
    return way;
}
