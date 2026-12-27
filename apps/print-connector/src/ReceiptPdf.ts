import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';

import type { ConnectorClient } from '~/print-connector/ConnectorClient';
import type { ClaimedJob } from '~/printing/contracts';

import { ConnectorError } from '~/print-connector/ConnectorError';
import { PaperLayout } from '~/printing/protocol';

export class ReceiptPdf {
    constructor(
        private readonly client: ConnectorClient,
        private readonly configuredBrowser?: string,
    ) {}

    async render(job: ClaimedJob): Promise<Buffer> {
        const executablePath = this.browser();
        const css = await this.client.stylesheet(job.cssUrl);
        const html = job.html
            .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
            .replace(/<link\b[^>]*>/gi, '')
            .replace('</head>', `<style>${css}</style></head>`);
        const directory = await mkdtemp(join(tmpdir(), 'mino-print-'));
        try {
            const browser = await puppeteer.launch({
                executablePath,
                headless: true,
                pipe: true,
                userDataDir: directory,
                env: {
                    PATH: process.env.PATH,
                    HOME: process.env.HOME,
                    TMPDIR: process.env.TMPDIR,
                    TEMP: process.env.TEMP,
                    USERPROFILE: process.env.USERPROFILE,
                    SYSTEMROOT: process.env.SYSTEMROOT,
                    WINDIR: process.env.WINDIR,
                    LOCALAPPDATA: process.env.LOCALAPPDATA,
                },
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
                    timeout: 20000,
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
                        if (!rule) throw new Error('Page rule missing');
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
                        timeout: 20000,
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

    available(): void {
        this.browser();
    }

    private browser(): string {
        const candidates = this.configuredBrowser
            ? [this.configuredBrowser]
            : [
                  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
                  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
                  join(
                      process.env.PROGRAMFILES ?? 'C:\\Program Files',
                      'Google',
                      'Chrome',
                      'Application',
                      'chrome.exe',
                  ),
                  join(
                      process.env.PROGRAMFILES ?? 'C:\\Program Files',
                      'Microsoft',
                      'Edge',
                      'Application',
                      'msedge.exe',
                  ),
                  join(
                      process.env['PROGRAMFILES(X86)'] ??
                          'C:\\Program Files (x86)',
                      'Microsoft',
                      'Edge',
                      'Application',
                      'msedge.exe',
                  ),
                  join(
                      process.env.LOCALAPPDATA ?? homedir(),
                      'Google',
                      'Chrome',
                      'Application',
                      'chrome.exe',
                  ),
                  '/usr/bin/google-chrome',
                  '/usr/bin/chromium',
              ];
        const executable = candidates.find((path) => existsSync(path));
        if (!executable)
            throw new ConnectorError(
                'Installeer Chrome of Edge, of geef --browser met het uitvoerbare bestand op.',
            );
        return executable;
    }
}
