import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres';

import { editPrivacyPage } from '~/content/utilities/edit-privacy-page';
import { addMeasuring } from '~/content/utilities/privacy-measuring';

export async function up(args: MigrateUpArgs): Promise<void> {
    await editPrivacyPage(args, {
        add: addMeasuring,
        missing: 'the paragraph about Cloudflare',
        what: 'The measuring by Cloudflare',
    });
}

export async function down({ payload }: MigrateDownArgs): Promise<void> {
    payload.logger.warn(
        'The words about measuring stay: the owner edits the page in Payload.',
    );
}
