import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { renderMail, type ShopDetails } from '@minomarkt/emails';
import { Look, mailInLook } from '@minomarkt/emails/lib/look';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import { defineCommand } from 'citty';

import { listAll } from '~/cli/commands/mails/list-all';
import { ui } from '~/cli/ui';
import { NoInput, show } from '~/cli/work';
import { readShopDetails } from '~/workflows/messages/shop-details';

async function writeFiles(
    folder: string,
    { message, number, sample: { values } }: ReturnType<typeof listAll>[number],
    shop: ShopDetails,
): Promise<void> {
    const file = (end: string): string =>
        path.join(folder, `${number}-${message.kind}.${end}`);
    if (message.channel === MessageChannel.Sms) {
        await writeFile(file('txt'), message.write(values, shop));
        return;
    }
    const { html, subject, text } = await renderMail(message, values, shop);
    await Promise.all([
        ...Object.values(Look).map((look) =>
            writeFile(file(`${look}.html`), mailInLook(html, look)),
        ),
        writeFile(file('txt'), `${subject}\n\n${text}`),
    ]);
}

export const command = defineCommand({
    meta: {
        description:
            'Write every mail (light, dark and as text) and SMS to files',
        name: 'export',
    },
    run: ({ args }) =>
        show(args, {
            input: NoInput,
            run: async () => {
                const shop = await readShopDetails();
                const folder = await mkdtemp(path.join(tmpdir(), 'mails-'));
                const all = listAll();
                await Promise.all(
                    all.map((entry) => writeFiles(folder, entry, shop)),
                );
                ui.lines([`${all.length} berichten staan in ${folder}.`]);
            },
        }),
});
