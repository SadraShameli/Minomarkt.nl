import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { config } from 'dotenv';
import type { Plugin } from 'vite';
import { defineConfig } from 'vite';

import { documentColorAsset } from './assets/build/document-colors.ts';
import { mouseHover } from './assets/build/mouse-hover.ts';
import { browserTextSize } from './assets/build/text-size.ts';

config({ quiet: true });

const folderBuild = 'dist';
const oldestBrowsers = ['chrome111', 'edge111', 'firefox114', 'safari16.0'];
const fixedTextSizes = [
    'assets/admin/',
    'assets/styles/menu-tv/',
    'assets/styles/receipt',
];
const isDevelopment = process.env.NODE_ENV === 'development';

if (!fs.existsSync(folderBuild)) {
    fs.mkdirSync(folderBuild, {
        recursive: true,
    });
}

const hotFileManager = (): Plugin => {
    const hotFile = path.join(folderBuild, 'hot');
    let ownsHotFile = false;

    return {
        name: 'wordpress-hot-file',
        config(_config, environment) {
            if (environment.command !== 'serve') {
                fs.rmSync(hotFile, { force: true });
                return;
            }
            const serverUrl = new URL(
                execFileSync(
                    'php',
                    [
                        path.resolve('docker/development/environment.php'),
                        'vite-url',
                    ],
                    { encoding: 'utf8' },
                ).trim(),
            );
            const publicUrl = new URL(
                execFileSync(
                    'php',
                    [
                        path.resolve('docker/development/environment.php'),
                        'vite-public-url',
                    ],
                    { encoding: 'utf8' },
                ).trim(),
            );
            return {
                base: publicUrl.pathname + '/',
                server: {
                    host: serverUrl.hostname,
                    origin: publicUrl.origin,
                    port: Number(serverUrl.port),
                    strictPort: true,
                    ws: {
                        protocol: 'wss',
                        host: publicUrl.hostname,
                        clientPort: 443,
                    },
                },
            };
        },
        configureServer(server) {
            const removeHotFile = (): void => {
                if (
                    ownsHotFile &&
                    fs.existsSync(hotFile) &&
                    fs.readFileSync(hotFile, 'utf8') ===
                        server.config.server.origin +
                            server.config.base.replace(/\/$/, '')
                ) {
                    fs.unlinkSync(hotFile);
                }
                ownsHotFile = false;
            };
            const shutdown = (): void => {
                removeHotFile();
                void server.close().then(
                    () => process.exit(0),
                    (error: unknown) => {
                        console.error('[Mino Vite] Shutdown failed', error);
                        process.exit(1);
                    },
                );
            };
            process.once('exit', removeHotFile);
            process.once('SIGINT', shutdown);
            process.once('SIGTERM', shutdown);

            server.httpServer?.once('listening', () => {
                const serverUrl = server.config.server.origin;
                if (serverUrl === undefined) {
                    throw new Error('The local Vite origin is missing.');
                }
                fs.writeFileSync(
                    hotFile,
                    serverUrl + server.config.base.replace(/\/$/, ''),
                );
                ownsHotFile = true;
            });

            server.httpServer?.once('close', () => {
                process.off('exit', removeHotFile);
                process.off('SIGINT', shutdown);
                process.off('SIGTERM', shutdown);
                removeHotFile();
            });
        },
    };
};

export default defineConfig({
    base: isDevelopment ? '' : './',
    publicDir: isDevelopment ? '' : false,
    build: {
        manifest: 'manifest.json',
        sourcemap: isDevelopment,
        outDir: folderBuild,
        target: oldestBrowsers,
        rolldownOptions: {
            input: {
                appScripts: path.resolve(`assets/scripts/app.ts`),
                appStyles: path.resolve(`assets/styles/app.scss`),
                accountStyles: path.resolve('assets/styles/account.scss'),
                cartStyles: path.resolve('assets/styles/cart.scss'),
                catalogueStyles: path.resolve('assets/styles/catalogue.scss'),
                checkoutStyles: path.resolve('assets/styles/checkout.scss'),
                headerBarStyles: path.resolve('assets/styles/header-bar.scss'),
                controlStyles: path.resolve('assets/styles/controls.scss'),
                aboutStyles: path.resolve('assets/styles/about.scss'),
                articleStyles: path.resolve('assets/styles/article.scss'),
                cateringStyles: path.resolve('assets/styles/catering.scss'),
                contactStyles: path.resolve('assets/styles/contact.scss'),
                knowledgeBaseStyles: path.resolve('assets/styles/knowledge_base.scss'),
                searchStyles: path.resolve('assets/styles/search.scss'),
                storeStyles: path.resolve('assets/styles/store.scss'),
                pagePartsStyles: path.resolve('assets/styles/page-parts.scss'),
                homeStyles: path.resolve('assets/styles/home.scss'),
                legalStyles: path.resolve('assets/styles/legal.scss'),
                menuStyles: path.resolve('assets/styles/menu.scss'),
                menuTvStyles: path.resolve('assets/styles/menu_tv.scss'),
                productStyles: path.resolve('assets/styles/product.scss'),
                bundleStyles: path.resolve('assets/styles/bundle.scss'),
                bundlesStyles: path.resolve('assets/styles/bundles.scss'),
                welcomeStyles: path.resolve('assets/styles/welcome_offer.scss'),
                missingStyles: path.resolve('assets/styles/404.scss'),
                sectionStyles: path.resolve('assets/styles/sections.scss'),
                pageStyles: path.resolve('assets/styles/page.scss'),
                noticeStyles: path.resolve('assets/styles/notice.scss'),
                adminScripts: path.resolve(`assets/admin/admin-script.ts`),
                adminStyles: path.resolve(`assets/admin/admin-style.scss`),
                wordpressStyles: path.resolve('assets/styles/wordpress.scss'),
                receiptStyles: path.resolve('assets/styles/receipt.scss'),
                thermalReceiptStyles: path.resolve('assets/styles/receipt-thermal.scss'),
                receiptScripts: path.resolve('assets/admin/receipt.ts'),
            },
            output: {
                codeSplitting: true,
            },
        },
    },
    plugins: [hotFileManager(), documentColorAsset(folderBuild)],
    server: {
        cors: {
            origin: true,
            credentials: true,
        },
        watch: {
            ignored: [
                '**/node_modules/**',
                '**/public/**',
                'vendor/**',
                '**/tests/**',
            ],
        },
    },
    resolve: {
        alias: {
            '~bootstrap': path.resolve('node_modules/bootstrap'),
            '~fonts': path.resolve(`assets/fonts`),
            '~icons': path.resolve(`assets/icons`),
            '~': path.resolve(`assets`),
        },
    },
    dev: {
        sourcemap: {
            css: true,
        },
    },
    css: {
        postcss: { plugins: [mouseHover(), browserTextSize(fixedTextSizes)] },
        preprocessorOptions: {
            scss: {
                api: 'modern-compiler' as const,
                quietDeps: true,
                silenceDeprecations: [
                    'global-builtin',
                    'import',
                ],
            } as Record<string, unknown>,
        },
    },
});
