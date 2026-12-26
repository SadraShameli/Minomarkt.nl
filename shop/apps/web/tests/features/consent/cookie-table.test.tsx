import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CookieTable } from '~/features/consent/cookie-table';
import { SERVICES } from '~/features/consent/services';

const { enterFoldContent } = vi.hoisted(() => ({
    enterFoldContent: vi.fn(),
}));

vi.mock('~/features/consent/fold-content', () => ({
    enterFoldContent,
    FOLD_PART_MARK: 'data-fold-part',
}));
vi.mock('~/lib/hold-place', () => ({ holdPlace: vi.fn() }));

function foldOf(name: string): HTMLElement {
    const fold = document.querySelector<HTMLElement>(
        `[data-service="${name}"]`,
    );
    if (!fold) {
        throw new Error(`No fold for ${name}`);
    }
    return fold;
}

describe('the cookie list', () => {
    it('has a fold per service with its use, sharing and values', () => {
        render(<CookieTable />);
        for (const { name, sharing, stored, use } of SERVICES) {
            const text = foldOf(name).textContent;
            expect(text).toContain(use);
            expect(text).toContain(sharing);
            for (const value of stored) {
                expect(text).toContain(value.name);
                expect(text).toContain(value.purpose);
                expect(text).toContain(value.period);
            }
        }
    });

    it('says so when a service stores nothing', () => {
        render(<CookieTable />);
        const text = foldOf('Mollie').textContent;
        expect(text).toContain('plaatst geen cookies');
        expect(foldOf('Mollie').querySelector('table')).toBeNull();
    });

    it('lets the content of an opened fold come in, once', () => {
        render(<CookieTable />);
        fireEvent.click(screen.getByRole('button', { name: /^Clarity/ }));
        fireEvent.click(screen.getByRole('button', { name: /^Mollie/ }));
        expect(enterFoldContent.mock.calls).toEqual([
            [foldOf('Clarity')],
            [foldOf('Mollie')],
        ]);
    });
});
