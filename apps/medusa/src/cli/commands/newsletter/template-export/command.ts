import { newsletterTemplate } from '@minomarkt/emails/messages/customers/newsletter-template';
import { defineCommand } from 'citty';

import { ui } from '~/cli/ui';
import { NoInput, show } from '~/cli/work';
import { readShopDetails } from '~/workflows/messages/shop-details';

export const command = defineCommand({
    meta: {
        description: 'Show the confirmation mail as HTML and send nothing',
        name: 'template-export',
    },
    run: ({ args }) =>
        show(args, {
            input: NoInput,
            run: async () => {
                const { html } = await newsletterTemplate(
                    await readShopDetails(),
                );
                ui.lines([html]);
            },
        }),
});
