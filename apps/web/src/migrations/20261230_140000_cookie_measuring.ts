import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres';

import { addCookieMeasuring } from '~/content/utilities/cookie-measuring';
import { editPage } from '~/content/utilities/edit-page';
import { PageLink } from '~/content/utilities/page-link-list';

export async function up(args: MigrateUpArgs): Promise<void> {
    await editPage(args, {
        add: addCookieMeasuring,
        missing: 'the sentence that other statistics are off',
        page: PageLink.Cookies,
        what: 'The measuring by Cloudflare',
    });
}

export async function down({ payload }: MigrateDownArgs): Promise<void> {
    payload.logger.warn(
        'The words about measuring stay: the owner edits the page in Payload.',
    );
}
