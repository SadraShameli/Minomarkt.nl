import {
    type MailMessage,
    renderMail,
    type ShopDetails,
} from '@minomarkt/emails';
import { senderOf } from '@minomarkt/emails/lib/sender';
import { readMode, ShopMode } from '@minomarkt/shared/mode';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';

import { readEnvironment } from '~/environment';
import {
    LettermintService,
    type MailContent,
    type Picture,
} from '~/modules/lettermint/service';

const LONGEST_ANSWER_MS = 10_000;
const AMPERSAND = '&amp;';
const PICTURE = /(?<=\ssrc=")[^"]+(?=")/g;
const PICTURE_TYPES = 'image/png, image/jpeg';

export interface TestMail {
    readonly message: MailMessage;
    readonly number: string;
    readonly values: unknown;
}

async function readPicture(
    address: string,
    name: string,
): Promise<Picture | null> {
    const { SITE_ADDRESS, SITE_URL } = readEnvironment();
    const { origin, pathname, search } = new URL(
        address.replaceAll(AMPERSAND, '&'),
    );
    if (origin !== new URL(SITE_ADDRESS).origin) {
        return null;
    }
    const answer = await fetch(new URL(`${pathname}${search}`, SITE_URL), {
        headers: { accept: PICTURE_TYPES },
        signal: AbortSignal.timeout(LONGEST_ANSWER_MS),
    });
    const type = answer.headers.get('content-type') ?? '';
    if (!answer.ok || !type.startsWith('image/')) {
        await answer.body?.cancel();
        return null;
    }
    return {
        content: Buffer.from(await answer.arrayBuffer()).toString('base64'),
        content_id: `${name}@test-mail`,
        content_type: type,
        filename: name,
    };
}

async function takePicturesAlong(
    html: string,
): Promise<Pick<MailContent, 'attachments' | 'html'>> {
    const addresses = [...new Set(html.match(PICTURE))];
    const found = await Promise.all(
        addresses.map(async (address, index) => ({
            address,
            picture: await readPicture(address, `foto-${index + 1}`),
        })),
    );
    let shown = html;
    const attachments: Picture[] = [];
    for (const { address, picture } of found) {
        if (picture === null) {
            continue;
        }
        attachments.push(picture);
        shown = shown.replaceAll(
            `src="${address}"`,
            () => `src="cid:${picture.content_id}"`,
        );
    }
    return {
        ...(attachments.length > 0 && { attachments }),
        html: shown,
    };
}

export async function sendTestMail(
    { message, number, values }: TestMail,
    shop: ShopDetails,
    to: string,
): Promise<string> {
    const { headers, html, subject, text } = await renderMail(
        message,
        values,
        shop,
    );
    const { from, replyTo, route } = senderOf(
        message,
        values,
        shop,
        readEnvironment().EMAIL_FROM,
    );
    const id = `test_${crypto.randomUUID()}`;
    const shown =
        readMode() === ShopMode.Live ? { html } : await takePicturesAlong(html);
    const content = {
        ...shown,
        headers,
        replyTo,
        subject: `[Test ${number}] ${subject}`,
        text,
    } satisfies MailContent;
    await new LettermintService().send({
        channel: MessageChannel.Email,
        content,
        from,
        provider_data: { key: id, message: id, route },
        template: message.kind,
        to,
    });
    return content.subject;
}
