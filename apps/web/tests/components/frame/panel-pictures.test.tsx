import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';

import {
    PanelPictures,
    usePanelPictures,
} from '~/components/frame/panel-pictures';

vi.mock('~/components/motion/reduced', () => ({
    hasReducedMotion: () => true,
}));
vi.mock('~/components/photo/photo', () => ({ Photo: () => null }));

const PHOTOS = ['shop', 'fries'].map((id): Photo => ({
    address: `/${id}.jpg`,
    alternativeText: '',
    height: 1,
    id,
    width: 1,
}));

function Panel() {
    const [isOpen, setIsOpen] = useState(true);
    const { follow, startIn } = usePanelPictures('shop');

    return (
        <>
            <button onClick={() => setIsOpen(!isOpen)} type="button">
                panel
            </button>
            <button
                onClick={({ currentTarget }) => follow(currentTarget, 'fries')}
                type="button"
            >
                link
            </button>
            {isOpen && <PanelPictures photos={PHOTOS} startIn={startIn} />}
        </>
    );
}

function shownPhotos(): (string | undefined)[] {
    return [...document.querySelectorAll<HTMLElement>('[data-shown]')].map(
        ({ dataset }) => dataset.picture,
    );
}

function press(name: string): void {
    fireEvent.click(screen.getByRole('button', { name }));
}

it('follows the link again after the panel was closed', () => {
    render(<Panel />);
    expect(shownPhotos()).toEqual(['shop']);
    press('link');
    expect(shownPhotos()).toEqual(['fries']);
    press('panel');
    press('panel');
    expect(shownPhotos()).toEqual(['shop']);
    press('link');
    expect(shownPhotos()).toEqual(['fries']);
});
