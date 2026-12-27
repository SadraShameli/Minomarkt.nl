import puppeteer, {
    type Browser,
    type BrowserContext,
    type HTTPRequest,
    type HTTPResponse,
    type Page,
} from 'puppeteer-core';

import {
    type ImageRequest,
    type PageSource,
    type PdfRequest,
    RENDER_LIMITS,
    RenderError,
    RenderProblem,
    requireImageSide,
    requirePaperHeight,
} from './schemas.ts';
import { trimPaper } from './trim-paper.ts';

const PIXELS_PER_MILLIMETRE = 96 / 25.4;
const PRINT_SCALE = 300 / 96;
const MOST_BROWSERS_PER_FILE = 3;
const PROTOCOL_MILLISECONDS = RENDER_LIMITS.milliseconds + 5_000;
const READY = '[data-ready]:not([data-ready="false"])';
const FAILED = '[data-failed]:not([data-failed="false"])';
const INLINE_ADDRESS = /^(?:about|blob|data):/;

interface StartedBrowser {
    busy: number;
    files: number;
    isEnding: boolean;
    isLost: boolean;
    ready: Promise<Browser>;
}

interface PageLook {
    height: number;
    print: boolean;
    scale: number;
    width: number;
}

export class PageBrowser {
    readonly #executablePath: string | null;
    readonly #siteKey: string;
    #current: StartedBrowser | null = null;

    constructor(executablePath: string | null, siteKey: string) {
        this.#executablePath = executablePath;
        this.#siteKey = siteKey;
    }

    makePdf(request: PdfRequest, signal: AbortSignal): Promise<Uint8Array> {
        const { widthMm, heightMm } = request.paper;
        const look: PageLook = {
            height: toPixels(heightMm ?? 0),
            print: true,
            scale: PRINT_SCALE,
            width: toPixels(widthMm),
        };
        return this.#withPage(request.source, look, signal, async (page) => {
            const height = heightMm ?? (await fitPaper(page, widthMm));
            const pdf = await page.pdf({
                height: `${height}mm`,
                preferCSSPageSize: heightMm === undefined,
                printBackground: true,
                timeout: 0,
                width: `${widthMm}mm`,
            });
            return request.source.kind === 'path' && heightMm !== undefined
                ? trimPaper(pdf, { heightMm, widthMm })
                : pdf;
        });
    }

    makeImage(
        request: ImageRequest,
        signal: AbortSignal,
    ): Promise<Uint8Array> {
        const { widthPx, heightPx } = request.size;
        const look: PageLook = {
            height: heightPx ?? 1,
            print: false,
            scale: request.scale,
            width: widthPx,
        };
        return this.#withPage(request.source, look, signal, async (page) => {
            if (heightPx === undefined) {
                const height = await contentHeight(page);
                requireImageSide(height * request.scale);
            }
            return page.screenshot({
                fullPage: heightPx === undefined,
                type: 'png',
            });
        });
    }

    async stop(): Promise<void> {
        const started = this.#current;
        this.#current = null;
        if (started) {
            started.isEnding = true;
            await (await started.ready).close();
        }
    }

    async #withPage(
        source: PageSource,
        look: PageLook,
        signal: AbortSignal,
        work: (page: Page) => Promise<Uint8Array>,
    ): Promise<Uint8Array> {
        for (let browsers = 1; ; browsers += 1) {
            const started = this.#takeBrowser();
            try {
                return await this.#withBrowser(
                    started,
                    source,
                    look,
                    signal,
                    work,
                );
            } catch (error) {
                if (
                    !started.isLost ||
                    signal.aborted ||
                    browsers === MOST_BROWSERS_PER_FILE
                ) {
                    throw error;
                }
            }
        }
    }

    async #withBrowser(
        started: StartedBrowser,
        source: PageSource,
        look: PageLook,
        signal: AbortSignal,
        work: (page: Page) => Promise<Uint8Array>,
    ): Promise<Uint8Array> {
        try {
            const browser = await started.ready;
            signal.throwIfAborted();
            const context = await browser.createBrowserContext();
            const close = closeOnce(browser, context);
            signal.addEventListener('abort', close, { once: true });
            try {
                signal.throwIfAborted();
                const page = await context.newPage();
                return await this.#draw(page, source, look, work);
            } finally {
                signal.removeEventListener('abort', close);
                await close();
            }
        } finally {
            await this.#giveBack(started);
        }
    }

    async #draw(
        page: Page,
        source: PageSource,
        look: PageLook,
        work: (page: Page) => Promise<Uint8Array>,
    ): Promise<Uint8Array> {
        const broken = Promise.withResolvers<never>();
        const drawn = async (): Promise<Uint8Array> => {
            await prepare(page, look);
            await page.setRequestInterception(true);
            page.on('error', broken.reject);
            page.on('request', (request) => {
                this.#answer(request, page, source).catch(broken.reject);
            });
            await open(page, source);
            return work(page);
        };
        return Promise.race([broken.promise, drawn()]);
    }

    async #answer(
        request: HTTPRequest,
        page: Page,
        source: PageSource,
    ): Promise<void> {
        if (INLINE_ADDRESS.test(request.url())) {
            await request.continue();
            return;
        }
        if (source.kind === 'html') {
            await request.abort('blockedbyclient');
            throw new RenderProblem(
                RenderError.AddressRefused,
                'The HTML asks for something that is not inside it',
            );
        }
        if (URL.parse(request.url())?.origin !== source.address.origin) {
            await request.abort('blockedbyclient');
            return;
        }
        if (isPageItself(request, page)) {
            await request.continue({
                headers: { ...request.headers(), 'x-site-key': this.#siteKey },
            });
            return;
        }
        await request.continue();
    }

    #takeBrowser(): StartedBrowser {
        const current = this.#current;
        const started =
            current && current.files < RENDER_LIMITS.filesPerBrowser
                ? current
                : this.#start();
        started.busy += 1;
        started.files += 1;
        return started;
    }

    #start(): StartedBrowser {
        const started: StartedBrowser = {
            busy: 0,
            files: 0,
            isEnding: false,
            isLost: false,
            ready: this.#launch(),
        };
        const forget = (): void => {
            started.isLost = !started.isEnding;
            if (this.#current === started) {
                this.#current = null;
            }
        };
        started.ready.then(
            (browser) => {
                browser.once('disconnected', forget);
                browser.process()?.once('exit', (code, reason) => {
                    if (!started.isEnding) {
                        console.error(
                            `Chrome ended by itself: ${reason ?? code}`,
                        );
                    }
                });
            },
            forget,
        );
        this.#current = started;
        return started;
    }

    async #giveBack(started: StartedBrowser): Promise<void> {
        started.busy -= 1;
        if (
            started.busy > 0 ||
            started.files < RENDER_LIMITS.filesPerBrowser
        ) {
            return;
        }
        if (this.#current === started) {
            this.#current = null;
        }
        if (!started.isLost) {
            started.isEnding = true;
            await (await started.ready).close();
        }
    }

    #launch(): Promise<Browser> {
        return puppeteer.launch({
            ...(this.#executablePath
                ? { executablePath: this.#executablePath }
                : { channel: 'chrome' }),
            args: [
                '--disable-background-networking',
                '--lang=nl-NL',
                ...(process.platform === 'linux'
                    ? ['--disable-dev-shm-usage', '--no-sandbox']
                    : []),
            ],
            env: {
                HOME: process.env.HOME,
                PATH: process.env.PATH,
                TMPDIR: process.env.TMPDIR,
                TZ: 'Europe/Amsterdam',
            },
            handleSIGHUP: false,
            handleSIGINT: false,
            handleSIGTERM: false,
            headless: true,
            pipe: true,
            protocolTimeout: PROTOCOL_MILLISECONDS,
        });
    }
}

async function prepare(page: Page, look: PageLook): Promise<void> {
    page.setDefaultTimeout(0);
    await page.setViewport({
        deviceScaleFactor: look.scale,
        height: Math.max(look.height, 1),
        width: look.width,
    });
    if (look.print) {
        await page.emulateMediaType('print');
    }
}

async function open(page: Page, source: PageSource): Promise<void> {
    if (source.kind === 'html') {
        await page.setJavaScriptEnabled(false);
        await page.setContent(source.html, { waitUntil: 'load' });
        await page.evaluate(async () => {
            await document.fonts.ready;
        });
        return;
    }
    const answer = await goTo(page, source.address);
    if (!answer?.ok()) {
        throw new RenderProblem(
            RenderError.PageNotOpened,
            `The site answered ${answer?.status() ?? 'nothing'}`,
        );
    }
    await page.waitForSelector(`${FAILED}, ${READY}`);
    const failed = await page.$(FAILED);
    if (failed) {
        throw new RenderProblem(
            RenderError.PageFailed,
            await failed.evaluate(
                (element) => element.getAttribute('data-failed') ?? '',
            ),
        );
    }
}

async function goTo(page: Page, address: URL): Promise<HTTPResponse | null> {
    try {
        return await page.goto(address.href, {
            waitUntil: 'domcontentloaded',
        });
    } catch (error) {
        throw new RenderProblem(
            RenderError.PageNotOpened,
            'The site did not answer, or sent the page to another address',
            { cause: error },
        );
    }
}

function isPageItself(request: HTTPRequest, page: Page): boolean {
    return (
        request.isNavigationRequest() && request.frame() === page.mainFrame()
    );
}

function contentHeight(page: Page): Promise<number> {
    return page.evaluate(() => document.documentElement.scrollHeight);
}

async function fitPaper(page: Page, widthMm: number): Promise<number> {
    const pixelsHigh = (await contentHeight(page)) + 1;
    const heightMm = pixelsHigh / PIXELS_PER_MILLIMETRE;
    requirePaperHeight(heightMm);
    await page.evaluate(
        (rule) => {
            const sheet = new CSSStyleSheet();
            sheet.replaceSync(rule);
            document.adoptedStyleSheets.push(sheet);
        },
        `@page { margin: 0; size: ${widthMm}mm ${heightMm}mm; }`,
    );
    return heightMm;
}

function toPixels(lengthMm: number): number {
    return Math.round(lengthMm * PIXELS_PER_MILLIMETRE);
}

function closeOnce(
    browser: Browser,
    context: BrowserContext,
): () => Promise<void> {
    let closing: Promise<void> | null = null;
    return () => {
        closing ??= context.close().catch(() => {
            browser.process()?.kill('SIGKILL');
        });
        return closing;
    };
}
