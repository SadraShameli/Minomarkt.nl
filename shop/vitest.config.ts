import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

const SHOPS_AT_ONCE = 4;

function pathOf(name: string): string {
    return fileURLToPath(new URL(name, import.meta.url));
}

const config = defineConfig({
    resolve: {
        alias: {
            'server-only': pathOf('tests/stubs/server-only.ts'),
            '~/print-connector/': pathOf(
                'packages/connector/src/print-connector/',
            ),
            '~/printing/': pathOf('packages/print/src/printing/'),
            '~/': pathOf('apps/web/src/'),
        },
    },
    test: {
        env: { TZ: 'UTC' },
        exclude: ['**/node_modules/**', '**/.next/**', '**/.medusa/**'],
        projects: [
            {
                extends: true,
                test: {
                    environment: 'node',
                    include: [
                        '{apps,packages}/*/tests/**/*.test.ts',
                        '{infra,lint}/**/*.test.ts',
                        'tests/{carts,e2e,infra}/**/*.test.ts',
                    ],
                    name: 'unit',
                },
            },
            {
                extends: true,
                test: {
                    environment: 'happy-dom',
                    include: ['{apps,packages}/*/tests/**/*.test.tsx'],
                    name: 'dom',
                    setupFiles: ['tests/stubs/dom-setup.ts'],
                },
            },
            {
                extends: true,
                test: {
                    environment: 'node',
                    globalSetup: ['tests/integration/prepare.ts'],
                    hookTimeout: 240_000,
                    include: [
                        'tests/{integration,money,telegram}/**/*.test.ts',
                    ],
                    maxWorkers: SHOPS_AT_ONCE,
                    name: 'integration',
                    pool: 'forks',
                    server: {
                        deps: {
                            external: [
                                /\/apps\/medusa\/(?:src|tests)\//,
                                /\/packages\/[^/]+\/src\//,
                            ],
                        },
                    },
                    testTimeout: 60_000,
                },
            },
        ],
        reporters: ['minimal'],
    },
});

export default config;
