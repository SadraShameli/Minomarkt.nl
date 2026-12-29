import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres';

import { editPage } from '~/content/utilities/edit-page';
import { PageLink } from '~/content/utilities/page-link-list';
import { addCloudflare } from '~/content/utilities/privacy-cloudflare';

export async function up(args: MigrateUpArgs): Promise<void> {
    await editPage(args, {
        add: addCloudflare,
        missing: 'the list with Backblaze',
        page: PageLink.Privacy,
        what: 'Cloudflare',
    });
}

export async function down({ payload }: MigrateDownArgs): Promise<void> {
    payload.logger.warn(
        'The paragraph about Cloudflare stays: the owner edits the page in Payload.',
    );
}
