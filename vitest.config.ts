import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

const SHOPS_AT_ONCE = Math.min(3, availableParallelism());

function pathOf(name: string): string {
    return fileURLToPath(new URL(name, import.meta.url));
}

const config = defineConfig({
    resolve: {
        alias: {
            'next/font/local': pathOf('tests/stubs/next-font-local.ts'),
            'server-only': pathOf('apps/web/node_modules/server-only/empty.js'),
        },
        tsconfigPaths: true,
    },
    test: {
        allowOnly: false,
        env: { __NEXT_MANUAL_TRAILING_SLASH: 'true', TZ: 'UTC' },
        exclude: ['**/node_modules/**', '**/.next/**', '**/.medusa/**'],
        projects: [
            {
                extends: true,
                test: {
                    environment: 'node',
                    include: [
                        '{apps,packages}/*/tests/**/*.test.ts',
                        'tests/unit/**/*.test.ts',
                    ],
                    name: 'unit',
                    setupFiles: ['apps/web/tests/stubs/intl-setup.ts'],
                },
            },
            {
                extends: true,
                test: {
                    environment: 'happy-dom',
                    include: ['{apps,packages}/*/tests/**/*.test.tsx'],
                    name: 'dom',
                    setupFiles: [
                        'tests/stubs/dom-setup.ts',
                        'apps/web/tests/stubs/intl-setup.ts',
                    ],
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
        slowTestThreshold: 300,
        testTimeout: 10_000,
    },
});

export default config;
