import { LOCALES } from '@minomarkt/shared/values/locale';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { use, useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import GlobalError from '~/app/global-error';
import { PRESSES_READY } from '~/components/frame/keep-presses';
import { messagesIn } from '~/lib/i18n/messages';
import { noteLeaving, watchLeaving } from '~/lib/page-leaving';

vi.mock('next-intl', async (load) => ({
    ...(await load<object>()),
    useTranslations: () => {
        throw new Error('There are no texts around this page.');
    },
}));

const BROKEN = Object.assign(new Error('private words'), { digest: '4521' });

beforeEach(() => {
    vi.spyOn(console, 'error').mockReturnValue(undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

it.each([
    ['tells an error of the browser', new Error('private words'), 1, null],
    [
        'does not tell an error of the server twice',
        BROKEN,
        0,
        'Foutnummer: 4521',
    ],
])('%s', (_, error, times, number) => {
    const tell = vi.fn();
    vi.stubGlobal('reportError', tell);
    render(<GlobalError error={error} reset={vi.fn()} retry={vi.fn()} />);
    expect(tell).toHaveBeenCalledTimes(times);
    expect(screen.getByRole('button').textContent).toBe('Opnieuw proberen');
    expect(document.body.textContent).toContain('Er ging iets mis');
    expect(document.body.textContent).not.toContain('private words');
    expect(/Foutnummer.*$/.exec(document.body.textContent)?.[0] ?? null).toBe(
        number,
    );
});

it.each(LOCALES)('uses the %s address before the layout loads', (locale) => {
    const before = window.location.href;
    try {
        window.history.replaceState(null, '', `/${locale}/`);
        render(<GlobalError error={BROKEN} reset={vi.fn()} retry={vi.fn()} />);
        const { faults } = messagesIn(locale);
        expect(screen.getByRole('button').textContent).toBe(faults.retry);
        expect(document.body.textContent).toContain(faults.general);
    } finally {
        window.history.replaceState(null, '', before);
    }
});

it('says that a press can be answered, so an early one is not lost', async () => {
    const onReady = Promise.withResolvers<undefined>();
    document.addEventListener(PRESSES_READY, () => onReady.resolve(undefined), {
        once: true,
    });
    render(<GlobalError error={BROKEN} reset={vi.fn()} retry={vi.fn()} />);
    await expect(onReady.promise).resolves.toBeUndefined();
});

it('shows without the texts of a page that it tries again', async () => {
    const page: PromiseWithResolvers<string> = Promise.withResolvers();

    function Page({ text }: { readonly text: Promise<string> }) {
        return (
            <html lang="nl">
                <body>
                    <p>{use(text)}</p>
                </body>
            </html>
        );
    }

    function Site() {
        const [text, setText] = useState<Promise<string>[]>([]);
        const [asked] = text;
        return asked ? (
            <Page text={asked} />
        ) : (
            <GlobalError
                error={BROKEN}
                reset={vi.fn()}
                retry={() => setText([page.promise])}
            />
        );
    }

    render(<Site />);
    const button = screen.getByRole('button');
    expect(button.getAttribute('aria-busy')).toBe('false');
    await act(async () => {
        fireEvent.click(button);
    });
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.querySelector('[data-slot=spinner]')).not.toBeNull();
    await act(async () => {
        page.resolve('Menu');
        await page.promise;
    });
    expect(screen.getByText('Menu')).toBeDefined();
});

it('stays without a connection and says so', () => {
    const retry = vi.fn();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    render(<GlobalError error={BROKEN} reset={vi.fn()} retry={retry} />);
    expect(screen.getByRole('status').textContent).toBe('');
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('status').textContent).toBe(
        'Er is geen internet. Probeer het zo nog eens.',
    );
    expect(retry).not.toHaveBeenCalled();
});

it('is no fault when the browser is going to another page', () => {
    const tell = vi.fn();
    vi.stubGlobal('reportError', tell);
    watchLeaving();
    noteLeaving();
    render(
        <GlobalError
            error={new TypeError('Load failed')}
            reset={vi.fn()}
            retry={vi.fn()}
        />,
    );
    expect(screen.queryByRole('button')).toBeNull();
    expect(tell).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('pageshow'));
});
