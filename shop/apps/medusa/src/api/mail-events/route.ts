import type {
    MedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { Webhook } from 'lettermint';

import { throwUnauthorized } from '../../lib/session.ts';
import { readKey } from '../../modules/system/settings/read.ts';
import {
    blockAddress,
    MailReport,
} from '../../workflows/messages/block-address.ts';

const TRY_AGAIN_LATER = 503;

async function readGenuine(
    { headers, rawBody }: MedusaRequest,
    secret: string,
): Promise<unknown> {
    const webhook = new Webhook(secret);
    if (!Buffer.isBuffer(rawBody)) {
        return throwUnauthorized();
    }
    try {
        return await webhook.verify(rawBody, headers);
    } catch {
        return throwUnauthorized();
    }
}

export async function POST(
    request: MedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const secret = await readKey(
        SettingGroup.Keys,
        'lettermintSigningSecret',
    );
    if (!secret.ok) {
        response.sendStatus(TRY_AGAIN_LATER);
        return;
    }
    const report = MailReport.parse(
        await readGenuine(request, secret.value),
    );
    await blockAddress(request.scope).run({ input: report });
    response.sendStatus(200);
}
