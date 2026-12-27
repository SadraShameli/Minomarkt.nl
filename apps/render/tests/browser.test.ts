import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PageBrowser } from '../src/browser.ts';
import type { PdfRequest } from '../src/schemas.ts';

const { launch } = vi.hoisted(() => ({ launch: vi.fn() }));

vi.mock('puppeteer-core', () => ({ default: { launch } }));

const FILE = new TextEncoder().encode('%PDF');
const REQUEST: PdfRequest = {
    paper: { heightMm: 210, widthMm: 148 },
    source: { html: '<p>Verzonnen</p>', kind: 'html' },
};
const never = new AbortController().signal;

function done() {
    return Promise.resolve();
}

function pretendBrowser(pdf: () => Promise<Uint8Array>) {
    const listeners: (() => void)[] = [];
    const browser = {
        close: vi.fn(done),
        createBrowserContext: () =>
            Promise.resolve({
                close: done,
                newPage: () => Promise.resolve(page),
            }),
        dropOut: () => {
            for (const tell of listeners.splice(0)) {
                tell();
            }
        },
        once: (name: string, listener: () => void) => {
            if (name === 'disconnected') {
                listeners.push(listener);
            }
        },
        process: () => null,
    };
    const page = {
        emulateMediaType: done,
        evaluate: done,
        on: vi.fn(),
        pdf,
        setContent: done,
        setDefaultTimeout: vi.fn(),
        setJavaScriptEnabled: done,
        setRequestInterception: done,
        setViewport: done,
    };
    return browser;
}

function droppingBrowser() {
    const browser = pretendBrowser(() => {
        browser.dropOut();
        return Promise.reject(new Error('Target closed'));
    });
    return browser;
}

beforeEach(() => {
    launch.mockReset();
});

describe('PageBrowser', () => {
    it('starts Chrome again when it dropped out, and makes the file', async () => {
        launch.mockResolvedValueOnce(droppingBrowser());
        launch.mockResolvedValueOnce(
            pretendBrowser(() => Promise.resolve(FILE)),
        );
        const browser = new PageBrowser(null, 'invented');
        await expect(browser.makePdf(REQUEST, never)).resolves.toBe(FILE);
        expect(launch).toHaveBeenCalledTimes(2);
    });

    it('gives up after three times', async () => {
        launch.mockImplementation(() => Promise.resolve(droppingBrowser()));
        const browser = new PageBrowser(null, 'invented');
        await expect(browser.makePdf(REQUEST, never)).rejects.toThrow(
            'Target closed',
        );
        expect(launch).toHaveBeenCalledTimes(3);
    });

    it('does not repeat a fault of the page itself', async () => {
        launch.mockResolvedValue(
            pretendBrowser(() => Promise.reject(new Error('Wrong page'))),
        );
        const browser = new PageBrowser(null, 'invented');
        await expect(browser.makePdf(REQUEST, never)).rejects.toThrow(
            'Wrong page',
        );
        expect(launch).toHaveBeenCalledOnce();
    });
});
