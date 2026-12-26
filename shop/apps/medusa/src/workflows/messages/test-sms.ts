import { randomUUID } from 'node:crypto';

import type { ShopDetails, SmsMessage } from '@minomarkt/emails';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';

import { BirdService } from '../../modules/bird/service.ts';

export interface TestSms {
    readonly message: SmsMessage;
    readonly values: unknown;
}

export function testSmsText(
    { message, values }: TestSms,
    shop: ShopDetails,
): string {
    return `[Test] ${message.write(values, shop)}`;
}

export async function sendTestSms(
    sms: TestSms,
    shop: ShopDetails,
    to: string,
): Promise<void> {
    const id = `test_${randomUUID()}`;
    await new BirdService().send({
        channel: MessageChannel.Sms,
        content: { text: testSmsText(sms, shop) },
        provider_data: { key: id, message: id },
        template: sms.message.kind,
        to,
    });
}
