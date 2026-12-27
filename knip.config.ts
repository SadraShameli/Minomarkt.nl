import type { KnipConfig } from 'knip';

const CODE = '**/*.{ts,tsx}';

const config: KnipConfig = {
    ignoreBinaries: ['docker', 'k6'],
    ignoreExportsUsedInFile: { interface: true, type: true },
    ignoreIssues: {
        'packages/print/src/printing/**': ['exports', 'types'],
    },
    workspaces: {
        '.': {
            entry: [
                'scripts/seed/{photos,shop,site}.ts',
                'tests/fakes/start.ts',
                'tests/load/*.{js,ts}',
            ],
            ignoreDependencies: [
                /^@medusajs\//,
                'eslint-plugin-better-tailwindcss',
                'tailwindcss',
            ],
            project: ['*.ts', '{scripts,tests}/**/*.{js,ts,tsx}'],
        },
        'apps/medusa': {
            entry: [
                'medusa-config.ts',
                'instrument.mts',
                'scripts/*.ts',
                'src/admin/{routes/**/page,widgets/**/*,i18n/index}.{ts,tsx}',
                'src/api/**/{route,middlewares}.ts',
                'src/{jobs,links,migration-scripts,scripts,search,subscribers}/**/*.ts',
                'src/modules/*/index.ts',
                'src/modules/*/migrations/*.ts',
                'src/workflows/hooks/**/*.ts',
            ],
            ignoreDependencies: [
                '@medusajs/admin-sdk',
                '@medusajs/cli',
                '@medusajs/dashboard',
            ],
            project: [`{src,tests}/${CODE}`, '*.{mts,ts}'],
        },
        'apps/render': {
            entry: ['instrument.ts', 'src/server.ts'],
            project: [`{src,tests}/${CODE}`, '*.ts'],
        },
        'apps/web': {
            entry: [
                'src/blocks/*/config.ts',
                'src/content/lists/make-lists.ts',
                'src/content/{designs,globals,plugins}/*.ts',
                'src/migrations/*.ts',
            ],
            project: [`{src,tests}/${CODE}`, '*.ts'],
        },
        'packages/emails': {
            entry: ['previews/*.tsx'],
            ignoreDependencies: ['@react-email/ui'],
            includeEntryExports: true,
            project: `{previews,src,tests}/${CODE}`,
        },
        'packages/*': {
            includeEntryExports: true,
            project: `{scripts,src,tests}/${CODE}`,
        },
    },
};

export default config;
