import type { KnipConfig } from 'knip';

const CODE = '**/*.{ts,tsx}';

const config: KnipConfig = {
    ignoreBinaries: ['docker', 'k6'],
    ignoreExportsUsedInFile: { interface: true, type: true },
    workspaces: {
        '.': {
            entry: [
                'infra/**/{main,run,server,start,restart-watch}.ts',
                'infra/legal/services.ts',
                'infra/release/{go-back,make-applications,release,step}.ts',
                'lint/plugin.ts',
                'tests/carts/compare.ts',
                'tests/load/*.{js,ts}',
            ],
            ignoreDependencies: [
                /^@medusajs\//,
                'eslint-plugin-better-tailwindcss',
                'tailwindcss',
            ],
            project: ['*.ts', '{infra,lint,tests}/**/*.{js,ts,tsx}'],
        },
        'apps/medusa': {
            entry: [
                'medusa-config.ts',
                'instrument.mts',
                'scripts/*.ts',
                'src/admin/{routes/**/page,widgets/**/*,i18n/index}.{ts,tsx}',
                'src/api/**/{route,middlewares}.ts',
                'src/{jobs,links,migration-scripts,scripts,search,start-data,subscribers}/**/*.ts',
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
            entry: [
                'instrument.ts',
                'src/server.ts',
                'watch/check-shop.ts',
            ],
            project: [`{src,tests,watch}/${CODE}`, '*.ts'],
        },
        'apps/web': {
            entry: [
                'src/blocks/*/config.ts',
                'src/content/lists/make-lists.ts',
                'src/content/{designs,globals,plugins,start-data}/*.ts',
                'src/migrations/*.ts',
            ],
            project: [`{src,tests}/${CODE}`, '*.ts'],
        },
        'packages/*': {
            includeEntryExports: true,
            project: `{scripts,src,tests}/${CODE}`,
        },
    },
};

export default config;
