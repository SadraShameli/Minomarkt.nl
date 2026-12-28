import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
    DEFAULT_LOCALE,
    Direction,
    directionOf,
    LANGUAGES,
    LOCALES,
} from '@minomarkt/shared/values/locale';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { lexicalEditor } from '@payloadcms/richtext-lexical';
import { nl } from '@payloadcms/translations/languages/nl';
import { buildConfig } from 'payload';
import sharp from 'sharp';

import { ADMIN_TEXTS } from '~/content/admin/texts';
import { articles } from '~/content/collections/articles';
import { logos } from '~/content/collections/logos';
import { media } from '~/content/collections/media';
import { menuDesigns } from '~/content/collections/menu-designs';
import { menus } from '~/content/collections/menus';
import { pages } from '~/content/collections/pages';
import { questionGroups } from '~/content/collections/question-groups';
import { questions } from '~/content/collections/questions';
import { quotes } from '~/content/collections/quotes';
import { topics } from '~/content/collections/topics';
import { users } from '~/content/collections/users';
import {
    FOLDER_SETTINGS,
    nameFoldersInDutch,
} from '~/content/folders/settings';
import { unknownErrorInDutch } from '~/content/hooks/refuse-file';
import {
    dropEmptyRefusal,
    reportLostConnections,
} from '~/content/hooks/report-lost-connections';
import { globals } from '~/content/lists/globals';
import { refresh } from '~/content/plugins/refresh';
import { seo } from '~/content/plugins/seo';
import { CONTENT_CONNECTIONS } from '~/database-pool';
import { environment } from '~/environment';
import { routes } from '~/lib/routes';

const LARGEST_FILE_MEGABYTES = 100;
const LARGEST_FILE_BYTES = LARGEST_FILE_MEGABYTES * 1024 * 1024;

const TO_STAFF_ADDRESS = '/content/admin/to-staff-address#ToStaffAddress';

const source = path.dirname(fileURLToPath(import.meta.url));

const built = buildConfig({
    admin: {
        avatar: 'default',
        components: {
            beforeDashboard: [
                '/content/admin/missing-shop-items#MissingShopItems',
            ],
            logout: { Button: '/content/admin/leave#Leave' },
            views: {
                inactivity: {
                    Component: TO_STAFF_ADDRESS,
                    exact: true,
                    path: '/logout-inactivity',
                },
                login: {
                    Component: TO_STAFF_ADDRESS,
                    exact: true,
                    path: '/login',
                },
                logout: {
                    Component: '/content/admin/leave#Leave',
                    exact: true,
                    path: '/logout',
                },
            },
        },
        dateFormat: 'd MMMM yyyy HH:mm',
        importMap: { baseDir: source },
        livePreview: {
            breakpoints: [
                { height: 844, label: 'Telefoon', name: 'phone', width: 390 },
                { height: 1024, label: 'Tablet', name: 'tablet', width: 768 },
            ],
            collections: [
                pages.slug,
                articles.slug,
                questions.slug,
                menus.slug,
            ],
            url: ({ collectionConfig, data, locale }) =>
                collectionConfig && data.id
                    ? routes.preview(
                          locale.code,
                          collectionConfig.slug,
                          `${data.id}`,
                      )
                    : null,
        },
        meta: { defaultOGImageType: 'off', titleSuffix: ' - Minomarkt' },
        timezones: {
            defaultTimezone: 'Europe/Amsterdam',
            supportedTimezones: [
                { label: 'Nederland', value: 'Europe/Amsterdam' },
            ],
        },
        user: users.slug,
    },
    collections: [
        pages,
        articles,
        topics,
        questions,
        questionGroups,
        quotes,
        logos,
        menus,
        menuDesigns,
        media,
        users,
    ],
    cors: [],
    csrf: [environment.SITE_ADDRESS],
    db: dropEmptyRefusal(
        postgresAdapter({
            migrationDir: path.join(source, 'migrations'),
            pool: {
                connectionString: environment.PAYLOAD_DATABASE_URL,
                max: CONTENT_CONNECTIONS,
            },
            push: false,
        }),
    ),
    editor: lexicalEditor(),
    folders: FOLDER_SETTINGS,
    globals,
    graphQL: { disable: true },
    hooks: { afterError: [unknownErrorInDutch] },
    i18n: {
        fallbackLanguage: 'nl',
        supportedLanguages: { nl },
        translations: { nl: ADMIN_TEXTS },
    },
    localization: {
        defaultLocale: DEFAULT_LOCALE,
        fallback: true,
        locales: LOCALES.map((code) => ({
            code,
            label: LANGUAGES[code].name,
            rtl: directionOf(code) === Direction.RightToLeft,
        })),
    },
    jobs: { autoRun: [{ cron: '* * * * *' }] },
    onInit: reportLostConnections,
    plugins: [refresh, seo],
    secret: environment.PAYLOAD_SECRET,
    sharp,
    telemetry: false,
    typescript: {
        outputFile: path.join(source, 'payload-types.ts'),
    },
    upload: {
        abortOnLimit: true,
        limits: { fileSize: LARGEST_FILE_BYTES + 1 },
        requestSizeLimit: 2 * LARGEST_FILE_BYTES,
        responseOnLimit: `Dit bestand is te groot. Een bestand mag hoogstens ${LARGEST_FILE_MEGABYTES} MB zijn.`,
    },
});

export default built.then(nameFoldersInDutch);
