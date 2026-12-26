import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { readMode, ShopMode } from '@minomarkt/shared/mode';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { lexicalEditor } from '@payloadcms/richtext-lexical';
import { nl } from '@payloadcms/translations/languages/nl';
import { buildConfig } from 'payload';
import sharp from 'sharp';

import { ADMIN_TEXTS } from '~/content/admin/texts';
import { users } from '~/content/collections/users';
import { globals, plugins } from '~/content/lists/made';
import { environment } from '~/environment';

const LARGEST_FILE_MEGABYTES = 20;
const LARGEST_FILE_BYTES = LARGEST_FILE_MEGABYTES * 1024 * 1024;

const source = path.dirname(fileURLToPath(import.meta.url));

export default buildConfig({
    admin: {
        avatar: 'default',
        dateFormat: 'd MMMM yyyy HH:mm',
        importMap: { baseDir: source },
        meta: { defaultOGImageType: 'off', titleSuffix: ' - Minomarkt' },
        user: users.slug,
    },
    collections: [users],
    cors: [],
    csrf: [environment.SITE_ADDRESS],
    db: postgresAdapter({
        migrationDir: path.join(source, 'migrations'),
        pool: { connectionString: environment.PAYLOAD_DATABASE_URL },
        push: readMode() === ShopMode.Local,
    }),
    editor: lexicalEditor(),
    folders: { browseByFolder: true, collectionSpecific: false },
    globals,
    graphQL: { disable: true },
    i18n: {
        fallbackLanguage: 'nl',
        supportedLanguages: { nl },
        translations: { nl: ADMIN_TEXTS },
    },
    jobs: { autoRun: [{ cron: '* * * * *' }] },
    plugins,
    secret: environment.PAYLOAD_SECRET,
    sharp,
    telemetry: false,
    typescript: {
        outputFile: path.join(source, 'content/lists/made-types.ts'),
    },
    upload: {
        abortOnLimit: true,
        limits: { fileSize: LARGEST_FILE_BYTES + 1 },
        responseOnLimit: `Dit bestand is te groot. Een bestand mag hoogstens ${LARGEST_FILE_MEGABYTES} MB zijn.`,
    },
});
