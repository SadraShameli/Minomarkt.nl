import type {
    ProviderSendNotificationDTO,
    ProviderSendNotificationResultsDTO,
} from '@medusajs/framework/types';
import { AbstractNotificationProviderService } from '@medusajs/framework/utils';
import { OutsideService, readMode, ShopMode } from '@minomarkt/shared/mode';
import { cleanPhone } from '@minomarkt/shared/phone';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { keepMessage } from '~/lib/kept-message';
import {
    faultNamed,
    requireKey,
    requireLeave,
    SendFaultName,
    throwSendFault,
} from '~/lib/sending';

import { readSettings } from '../system/settings/read.ts';
import { getSmsStatus, postSms } from './client.ts';
import { SmsNotification, SmsStatus } from './schemas.ts';

export const SmsState = {
    Delivered: 'delivered',
    Failed: 'failed',
    Underway: 'underway',
} as const;

export type SmsState = (typeof SmsState)[keyof typeof SmsState];

const STATES: Readonly<Record<SmsStatus, SmsState>> = {
    [SmsStatus.Accepted]: SmsState.Underway,
    [SmsStatus.Canceled]: SmsState.Failed,
    [SmsStatus.Delivered]: SmsState.Delivered,
    [SmsStatus.Expired]: SmsState.Failed,
    [SmsStatus.Failed]: SmsState.Failed,
    [SmsStatus.Rejected]: SmsState.Failed,
    [SmsStatus.Scheduled]: SmsState.Underway,
    [SmsStatus.Sent]: SmsState.Underway,
    [SmsStatus.Undelivered]: SmsState.Failed,
};

export class BirdService extends AbstractNotificationProviderService {
    static override identifier = 'bird';

    override async send(
        notification: ProviderSendNotificationDTO,
    ): Promise<ProviderSendNotificationResultsDTO> {
        const {
            content: { text },
            provider_data: details,
            template,
            to: input,
        } = SmsNotification.parse(notification);
        const to = cleanPhone(input);
        if (to === null) {
            return throwSendFault(faultNamed(SendFaultName.ReceiverWrong));
        }
        if (readMode() === ShopMode.Local) {
            await keepMessage(details.message, {
                buttons: [],
                channel: MessageChannel.Sms,
                html: null,
                kind: template,
                receiver: to,
                subject: '',
                text,
            });
            return {};
        }
        requireLeave(OutsideService.Sms, to);
        const key = await requireKey(SettingGroup.Keys, 'birdKey');
        const { birdSender: from } = await readSettings(SettingGroup.Keys);
        return { id: await postSms(key, { ...details, from, text, to }) };
    }
}

export async function readSmsState(
    id: string,
    receiver: string,
): Promise<SmsState> {
    requireLeave(OutsideService.Sms, cleanPhone(receiver) ?? receiver);
    const key = await requireKey(SettingGroup.Keys, 'birdKey');
    return STATES[await getSmsStatus(key, id)];
}
