import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';

import type { ClaimedJob } from '@minomarkt/shared/shapes/print-connector';
import { PaperLayout } from '@minomarkt/shared/values/order';
import puppeteer from 'puppeteer-core';

import type { ConnectorClient } from './connector-client.ts';
import { ConnectorError } from './connector-error.ts';
import { readBrowserVariables, readWindowsFolders } from './environment.ts';

const TIMEOUT_MS = 20_000;
const CHROME = ['Google', 'Chrome', 'Application', 'chrome.exe'];
const EDGE = ['Microsoft', 'Edge', 'Application', 'msedge.exe'];

function knownBrowsers(): string[] {
    const { ofPerson, programs, smallPrograms } = readWindowsFolders(homedir());
    return [
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
        path.join(programs, ...CHROME),
        path.join(programs, ...EDGE),
        path.join(smallPrograms, ...EDGE),
        path.join(ofPerson, ...CHROME),
        '/usr/bin/google-chrome',
        '/usr/bin/chromium',
    ];
}

export class ReceiptPdf {
    public constructor(
        private readonly client: ConnectorClient,
        private readonly chosenBrowser: string | null,
    ) {}

    public async render(job: ClaimedJob): Promise<Buffer> {
        const executablePath = this.requireBrowser();
        const css = await this.client.readStylesheet(job.cssUrl);
        const html = job.html
            .replaceAll(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
            .replaceAll(/<link\b[^>]*>/gi, '')
            .replace('</head>', () => `<style>${css}</style></head>`);
        const directory = await mkdtemp(path.join(tmpdir(), 'mino-print-'));
        try {
            const browser = await puppeteer.launch({
                executablePath,
                headless: true,
                pipe: true,
                userDataDir: directory,
                env: readBrowserVariables(),
                args: [
                    '--disable-background-networking',
                    '--no-first-run',
                    '--no-default-browser-check',
                ],
            });
            try {
                const page = await browser.newPage();
                await page.setJavaScriptEnabled(false);
                await page.setRequestInterception(true);
                page.on('request', (request) => {
                    void request.abort();
                });
                await page.setContent(html, {
                    waitUntil: 'load',
                    timeout: TIMEOUT_MS,
                });
                await page.evaluate(async (thermal) => {
                    await document.fonts.ready;
                    if (thermal) {
                        const style = document.querySelector('style');
                        const rule = Array.from(
                            style?.sheet?.cssRules ?? [],
                        ).find(
                            (entry): entry is CSSPageRule =>
                                entry instanceof CSSPageRule,
                        );
                        if (!rule) {
                            throw new Error('Page rule missing');
                        }
                        const box = document.body.getBoundingClientRect();
                        rule.style.setProperty(
                            'size',
                            `${box.width}px ${Math.ceil(box.height) + 1}px`,
                        );
                    }
                }, job.layout === PaperLayout.Thermal);
                return Buffer.from(
                    await page.pdf({
                        preferCSSPageSize: true,
                        printBackground: true,
                        displayHeaderFooter: false,
                        timeout: TIMEOUT_MS,
                    }),
                );
            } finally {
                await browser.close();
            }
        } catch {
            throw new ConnectorError(
                'De bon kon niet als PDF worden voorbereid. Controleer Chrome of Edge.',
            );
        } finally {
            await rm(directory, { recursive: true, force: true });
        }
    }

    public requireBrowser(): string {
        const candidates =
            this.chosenBrowser === null
                ? knownBrowsers()
                : [this.chosenBrowser];
        const executable = candidates.find((file) => existsSync(file));
        if (executable === undefined) {
            throw new ConnectorError(
                'Installeer Chrome of Edge, of geef --browser met het uitvoerbare bestand op.',
            );
        }
        return executable;
    }
}
