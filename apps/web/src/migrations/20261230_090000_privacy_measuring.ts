import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres';

import { editPage } from '~/content/utilities/edit-page';
import { PageLink } from '~/content/utilities/page-link-list';
import { addMeasuring } from '~/content/utilities/privacy-measuring';

export async function up(args: MigrateUpArgs): Promise<void> {
    await editPage(args, {
        add: addMeasuring,
        missing: 'the paragraph about Cloudflare',
        page: PageLink.Privacy,
        what: 'The measuring by Cloudflare',
    });
}

export async function down({ payload }: MigrateDownArgs): Promise<void> {
    payload.logger.warn(
        'The words about measuring stay: the owner edits the page in Payload.',
    );
}
