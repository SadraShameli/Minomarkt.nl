import { answered } from '@minomarkt/web/tests/answered';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import SiteFault from '~/app/[locale]/(site)/error';
import { ChosenPages } from '~/components/frame/chosen-pages';
import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import { noteLeaving, watchLeaving } from '~/lib/page-leaving';

vi.mock('~/components/drawings/moving-drawing', () => ({
    MovingDrawing: ({ children }: { readonly children: ReactNode }) => children,
}));

afterEach(() => {
    vi.unstubAllGlobals();
});

it('offers the phone number of the footer', async () => {
    vi.stubGlobal('reportError', vi.fn());
    render(
        <ChosenPages addresses={USUAL_ADDRESSES}>
            <footer data-site-footer="">
                <a href="tel:+31200001234">020 000 1234</a>
            </footer>
        </ChosenPages>,
    );
    render(
        <ChosenPages addresses={USUAL_ADDRESSES}>
            <SiteFault
                error={new Error('Invented fault')}
                reset={vi.fn()}
                retry={vi.fn()}
            />
        </ChosenPages>,
    );
    await answered();
    const link = screen.getByRole('link', { name: /^Bel/ });
    expect(link.getAttribute('href')).toBe('tel:+31200001234');
});

it('reports the fault before its look is there, and once', () => {
    const report = vi.fn();
    vi.stubGlobal('reportError', report);
    const error = new Error('Invented fault');
    render(<SiteFault error={error} reset={vi.fn()} retry={vi.fn()} />);
    expect(report).toHaveBeenCalledExactlyOnceWith(error);
});

it('leaves a fault of the server to the server, and shows its number', async () => {
    const report = vi.fn();
    vi.stubGlobal('reportError', report);
    const error = Object.assign(new Error('Invented'), { digest: '4521' });
    render(<SiteFault error={error} reset={vi.fn()} retry={vi.fn()} />);
    expect(report).not.toHaveBeenCalled();
    await expect(screen.findByText('4521')).resolves.toBeDefined();
    expect(screen.getByText(/^Foutnummer:/)).toBeDefined();
});

it('shows and tells nothing while the browser goes to another page', () => {
    const report = vi.fn();
    vi.stubGlobal('reportError', report);
    watchLeaving();
    noteLeaving();
    render(
        <SiteFault
            error={new TypeError('Load failed')}
            reset={vi.fn()}
            retry={vi.fn()}
        />,
    );
    expect(report).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
    window.dispatchEvent(new Event('pageshow'));
});
