import { SmsFault } from '@minomarkt/emails/lib/alerts';
import type { MedusaContainer } from '@medusajs/framework/types';
import {
    MessageChannel,
    MessageKind,
    MessageResult,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { personKeys } from '../../lib/person-key.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { hasSmsKind, keyForKind, SMS_WITHOUT_ADDRESS } from './channels.ts';
import { raiseSmsFailed } from './message-alerts.ts';
import type { MessageRow } from './message-row.ts';
import { type SavedContent, sealContent } from './saved-content.ts';

function isMessageKind(kind: string): kind is MessageKind {
    return Object.values<string>(MessageKind).includes(kind);
}

async function smsFor(
    scope: MedusaContainer,
    { key, kind }: MessageRow,
): Promise<{ key: string; kind: MessageKind } | null> {
    if (!isMessageKind(kind) || !hasSmsKind(kind)) {
        return null;
    }
    const { smsEnabled } = await readSettings(SettingGroup.Keys);
    const smsKind = SMS_WITHOUT_ADDRESS[kind];
    const smsKey = keyForKind(key, kind, smsKind);
    const [existing] = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages({ key: smsKey }, { select: ['id'], take: 1 });
    return smsEnabled && !existing ? { key: smsKey, kind: smsKind } : null;
}

export async function switchToSms(
    scope: MedusaContainer,
    row: MessageRow,
    { shop, sms }: SavedContent,
): Promise<boolean> {
    const target = sms ? await smsFor(scope, row) : null;
    const system = scope.resolve<SystemService>(SYSTEM_MODULE);
    if (sms === null || target === null) {
        return false;
    }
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
        values: sealContent({ shop, sms: null, values }),
    });
    return true;
}
