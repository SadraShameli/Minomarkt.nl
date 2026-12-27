import { newsletterTemplate } from '@minomarkt/emails/messages/customers/newsletter-template';
import { readMode, ShopMode } from '@minomarkt/shared/mode';
import { Channel } from '@minomarkt/shared/values/people';
import {
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';

import { ui } from '~/cli/ui';
import { change, CHANGE_ARGS, NoInput } from '~/cli/work';
import { openBrevo } from '~/lib/brevo/client';
import { logFault } from '~/workflows/customers/staff-act';
import { readShopDetails } from '~/workflows/messages/shop-details';
import { prepareTemplate } from '~/workflows/newsletter/prepare-template';

const ONLY_LIVE =
    'Dit kan alleen op de live site: de links en afbeeldingen in de mail wijzen naar deze site. Bekijk de mail met "newsletter template-export".';

export const command = defineCommand({
    args: CHANGE_ARGS,
    meta: {
        description: 'Put the confirmation mail at Brevo, or update it',
        name: 'template',
    },
    run: ({ args }) =>
        change(args, {
            action: StaffAction.SettingsChange,
            input: NoInput,
            preview: async () => {
                const { name, sender, subject } = await newsletterTemplate(
                    await readShopDetails(),
                );
                ui.lines([
                    `Bij Brevo zou de mail "${name}" worden gemaakt of bijgewerkt.`,
                    `Onderwerp: ${subject}`,
                    `Afzender: ${sender.name} <${sender.email}>`,
                    ...(readMode() === ShopMode.Live ? [] : [ONLY_LIVE]),
                ]);
            },
            run: async ({ person, scope }) => {
                if (readMode() !== ShopMode.Live) {
                    throw new Error(ONLY_LIVE);
                }
                if ((await openBrevo()) === null) {
                    throw new Error(
                        'Vul eerst bij de instellingen de sleutel en de lijst van Brevo in.',
                    );
                }
                const act = { channel: Channel.System, person };
                const { templateId } = await logFault(
                    scope,
                    act,
                    {
                        action: StaffAction.SettingsChange,
                        subject: SettingGroup.Newsletter,
                    },
                    async () => {
                        const { result } = await prepareTemplate(scope).run({
                            input: act,
                        });
                        return result;
                    },
                );
                ui.lines([
                    `De bevestigingsmail staat klaar bij Brevo als template ${templateId}.`,
                ]);
            },
        }),
});
