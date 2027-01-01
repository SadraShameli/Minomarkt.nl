import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Photo } from '~/components/photo/photo';

const OF_DISH = {
    address: '/api/media/file/pizza.webp',
    alternativeText: 'Pizza met champignons',
    id: '7',
};
const OF_PAGE = {
    ...OF_DISH,
    focus: { x: 10, y: 80 },
    height: 800,
    width: 1200,
};

describe('Photo', () => {
    it('loads when it comes near, unless it is the first', () => {
        const { rerender } = render(<Photo photo={OF_PAGE} sizes="50vw" />);
        const image = screen.getByRole('img', {
            name: 'Pizza met champignons',
        });
        expect(image.getAttribute('loading')).toBe('lazy');
        expect(image.dataset.far).toBe('');
        rerender(<Photo isFirst photo={OF_PAGE} sizes="50vw" />);
        expect(image.getAttribute('loading')).toBe('eager');
        expect(image.getAttribute('fetchpriority')).toBe('high');
        expect(image.dataset.far).toBeUndefined();
    });

    it('loads with the page without going before the first', () => {
        render(<Photo isEarly photo={OF_PAGE} sizes="50vw" />);
        const image = screen.getByRole('img');
        expect(image.getAttribute('loading')).toBe('eager');
        expect(image.getAttribute('fetchpriority')).toBeNull();
        expect(image.dataset.far).toBeUndefined();
    });

    it('keeps its own shape without a box', () => {
        render(<Photo photo={OF_PAGE} sizes="50vw" />);
        const image = screen.getByRole('img');
        expect(image.getAttribute('width')).toBe('1200');
        expect(image.getAttribute('height')).toBe('800');
    });

    it('fills a box around its focus point', () => {
        render(<Photo boxShape={1} photo={OF_PAGE} sizes="50vw" />);
        const image = screen.getByRole('img');
        expect(image.style.objectFit).toBe('cover');
        expect(image.style.objectPosition).toBe('10% 80%');
        expect(image.getAttribute('sizes')).toContain('calc(1.5 * (50vw))');
    });

    it('shows the photo of a dish through the same part', () => {
        render(<Photo boxShape={1} photo={OF_DISH} sizes="34px" />);
        const image = screen.getByRole('img');
        expect(image.getAttribute('width')).toBeNull();
        expect(image.getAttribute('sizes')).toMatch(/, 34px$/);
    });

    it('can be held back until somebody wants it', () => {
        const { rerender } = render(
            <Photo isHeld photo={OF_PAGE} sizes="50vw" />,
        );
        const image = screen.getByRole('img');
        expect(image.dataset.held).toBe('');
        rerender(<Photo photo={OF_PAGE} sizes="50vw" />);
        expect(image.dataset.held).toBeUndefined();
    });

    it('has the same address after every release', () => {
        vi.stubEnv('NEXT_DEPLOYMENT_ID', 'release-2');
        render(<Photo photo={OF_PAGE} sizes="50vw" />);
        expect(screen.getByRole('img').getAttribute('src')).toMatch(
            /&dpl=photo$/,
        );
        vi.unstubAllEnvs();
    });
});
