import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import SiteFault from '~/app/[locale]/(site)/error';
import { ChosenPages } from '~/components/frame/chosen-pages';
import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';

vi.mock('~/components/drawings/moving-drawing', () => ({
    MovingDrawing: ({ children }: { readonly children: ReactNode }) => children,
}));

afterEach(() => {
    vi.unstubAllGlobals();
});

it('offers the phone number of the footer', () => {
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
    expect(
        screen.getByRole('link', { name: /^Bel/ }).getAttribute('href'),
    ).toBe('tel:+31200001234');
});
