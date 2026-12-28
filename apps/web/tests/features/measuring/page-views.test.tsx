import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { isSamePage } from '~/features/measuring/page-views';

const { tellFault, startCheckoutAgain, startListsAgain } = vi.hoisted(() => ({
    tellFault: vi.fn(),
    startCheckoutAgain: vi.fn(),
    startListsAgain: vi.fn(),
}));

vi.mock('~/features/measuring/events', () => ({ startCheckoutAgain }));
vi.mock('~/features/measuring/list-views', () => ({ startListsAgain }));

const SITE = 'https://shop.example.test';
const START = `${SITE}/producten/`;

type ChangeAddress = History['pushState'];

class PretendBrowser {
    readonly location = { href: START };
    readonly changes: string[] = [];
    readonly pops: ((event: Event) => void)[] = [];
    readonly seenByNext: string[] = [];
    readonly history = {
        pushState: this.changer('push'),
        replaceState: this.changer('replace'),
    } as unknown as History;

    addEventListener(_: string, listener: (event: Event) => void): void {
        this.pops.push(listener);
    }

    goBackTo(address: string): boolean {
        this.location.href = new URL(address, START).href;
        const event = { stopImmediatePropagation: vi.fn() };
        this.pops[0]?.(event as unknown as Event);
        return event.stopImmediatePropagation.mock.calls.length === 0;
    }

    wrapAsTag(): string[] {
        const seen: string[] = [];
        const { history, location } = this;
        for (const method of ['pushState', 'replaceState'] as const) {
            const before = history[method].bind(history);
            history[method] = (...given) => {
                before(...given);
                seen.push(location.href.slice(SITE.length));
            };
        }
        return seen;
    }

    private changer(kind: string): ChangeAddress {
        return (_state, _title, url) => {
            this.location.href = new URL(url ?? '', this.location.href).href;
            const address = this.location.href.slice(SITE.length);
            this.changes.push(`${kind} ${address}`);
            this.seenByNext.push(address);
        };
    }
}

let browser: PretendBrowser;

async function guard(): Promise<void> {
    const { guardPageViews } = await import('~/features/measuring/page-views');
    guardPageViews();
}

function push(url: string): void {
    browser.history.pushState({}, '', url);
}

beforeEach(() => {
    vi.resetModules();
    browser = new PretendBrowser();
    vi.stubGlobal('window', browser);
    vi.stubGlobal('reportError', tellFault);
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

describe('another page', () => {
    it.each([
        ['/producten/', '/menu/', false],
        ['/producten/', '/producten/?kenmerk=halal', true],
        ['/producten/?_sort=price', '/producten/', true],
        ['/producten/', '/producten/#pizza', true],
        ['/producten/', '/producten/?pagina=2', false],
        ['/producten/?pagina=2', '/producten/?pagina=3', false],
        ['/producten/?pagina=2', '/producten/?kenmerk=halal', true],
        ['/zoeken/?zoek=wrap', '/zoeken/?zoek=pizza', false],
        ['/producten/?zoek=wrap', '/producten/?zoek=pizza', true],
        [
            '/zoeken/?zoek=wrap&soort=gerecht',
            '/zoeken/?zoek=wrap&soort=artikel',
            true,
        ],
    ])('from %s to %s is the same page: %s', (from, to, isSame) => {
        expect(isSamePage(SITE + from, SITE + to)).toBe(isSame);
    });
});

describe('the gate', () => {
    it('gives the tag pages only, and Next.js everything', async () => {
        await guard();
        const seen = browser.wrapAsTag();
        push('/producten/?kenmerk=halal');
        push('/menu/');
        browser.history.replaceState({}, '', '/menu/?utm_source=qr');
        expect(seen).toEqual(['/menu/']);
        expect(browser.changes).toEqual([
            'push /producten/?kenmerk=halal',
            'push /menu/',
            'replace /menu/?utm_source=qr',
        ]);
        expect(browser.seenByNext).toHaveLength(3);
    });

    it('serves two tags, also a late one, with one change', async () => {
        await guard();
        const first = browser.wrapAsTag();
        push('/menu/');
        const second = browser.wrapAsTag();
        push('/contact/');
        expect(first).toEqual(['/menu/', '/contact/']);
        expect(second).toEqual(['/contact/']);
        expect(browser.changes).toEqual(['push /menu/', 'push /contact/']);
    });

    it('works before any tag is there, and is set once', async () => {
        await guard();
        await guard();
        push('/menu/');
        expect(browser.changes).toEqual(['push /menu/']);
        expect(browser.pops).toHaveLength(1);
    });

    it('hides a private address from the tag', async () => {
        await guard();
        const seen = browser.wrapAsTag();
        push('/afrekenen/bestelling-ontvangen/1/?code=invented');
        expect(seen).toEqual([]);
        expect(browser.changes).toHaveLength(1);
    });

    it('lets the visitor go on when a tag fails', async () => {
        await guard();
        const fault = new Error('invented');
        browser.history.pushState = () => {
            throw fault;
        };
        push('/menu/');
        push('/menu/?utm_source=qr');
        expect(browser.changes).toEqual([
            'push /menu/',
            'push /menu/?utm_source=qr',
        ]);
        expect(tellFault).toHaveBeenCalledExactlyOnceWith(fault);
    });

    it('starts the counts again at each real page', async () => {
        await guard();
        push('/producten/?_sort=price');
        expect(startListsAgain).not.toHaveBeenCalled();
        push('/menu/');
        expect(startListsAgain).toHaveBeenCalledOnce();
        expect(startCheckoutAgain).toHaveBeenCalledOnce();
    });
});

describe('going back', () => {
    it('tells the tag about another page only', async () => {
        await guard();
        push('/producten/?_sort=price');
        push('/menu/');
        expect(browser.goBackTo('/producten/?_sort=price')).toBe(true);
        expect(browser.goBackTo('/producten/')).toBe(false);
        expect(browser.goBackTo('/producten/')).toBe(true);
    });
});
