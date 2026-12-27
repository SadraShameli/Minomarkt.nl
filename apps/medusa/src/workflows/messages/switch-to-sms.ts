import type { MedusaContainer } from '@medusajs/framework/types';
import { SmsFault } from '@minomarkt/emails/lib/alerts';
import {
    MessageChannel,
    type MessageKind,
    MessageResult,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';

import { personKeys } from '~/lib/person-key';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { isSmsOn } from '~/modules/system/settings/services-on';

import { hasSmsKind, keyForKind, SMS_WITHOUT_ADDRESS } from './channels';
import { raiseSmsFailed } from './message-alerts';
import type { MessageRow } from './message-row';
import { peopleIn } from './people-in-content';
import { type SavedContent, sealContent } from './saved-content';

async function smsFor(
    scope: MedusaContainer,
    { key, kind }: MessageRow,
): Promise<{ key: string; kind: MessageKind } | null> {
    if (!hasSmsKind(kind)) {
        return null;
    }
    const smsKind = SMS_WITHOUT_ADDRESS[kind];
    const smsKey = keyForKind(key, kind, smsKind);
    const [existing] = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages({ key: smsKey }, { select: ['id'], take: 1 });
    return !existing && (await isSmsOn())
        ? { key: smsKey, kind: smsKind }
        : null;
}

export async function switchToSms(
    scope: MedusaContainer,
    row: MessageRow,
    { language, shop, sms }: SavedContent,
): Promise<boolean> {
    const target = sms ? await smsFor(scope, row) : null;
    if (sms === null || target === null) {
        return false;
    }
    const system = scope.resolve<SystemService>(SYSTEM_MODULE);
    const { phone, values } = sms;
    const changed = {
        ...target,
        channel: MessageChannel.Sms,
        lease_until: null,
        person: personKeys({ phone }).phoneKey ?? null,
        receiver: phone,
    };
    if (phone === null) {
        await raiseSmsFailed(scope, { ...row, ...changed }, SmsFault.NoNumber);
        await system.updateMessages({
            ...changed,
            id: row.id,
            result: MessageResult.NoAddress,
            state: MessageState.NotNeeded,
            about: [],
            values: null,
        });
        return true;
    }
    await system.updateMessages({
        ...changed,
        attempts: 0,
        due_at: new Date(),
        id: row.id,
        last_error: null,
        result: null,
        sent_at: null,
        service_number: null,
        state: MessageState.Open,
        about: peopleIn(values),
        values: sealContent({ language, shop, sms: null, values }),
    });
    return true;
}
