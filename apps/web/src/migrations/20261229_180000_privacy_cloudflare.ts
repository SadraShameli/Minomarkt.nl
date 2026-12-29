import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres';

import { editPrivacyPage } from '~/content/utilities/edit-privacy-page';
import { addCloudflare } from '~/content/utilities/privacy-cloudflare';

export async function up(args: MigrateUpArgs): Promise<void> {
    await editPrivacyPage(args, {
        add: addCloudflare,
        missing: 'the list with Backblaze',
        what: 'Cloudflare',
    });
}

export async function down({ payload }: MigrateDownArgs): Promise<void> {
    payload.logger.warn(
        'The paragraph about Cloudflare stays: the owner edits the page in Payload.',
    );
}
