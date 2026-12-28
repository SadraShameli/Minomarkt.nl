import { render, screen } from '@testing-library/react';
import { assert, describe, expect, it } from 'vitest';

import { Button } from '~/components/ui/button';

const SIGN = '[data-slot=spinner]';

describe('a button that waits', () => {
    it.each([
        ['cannot be pressed for now', { 'aria-disabled': true }],
        ['is busy', { 'aria-busy': true }],
    ])('turns a sign over its words when it %s', (_name, state) => {
        render(<Button {...state}>Opslaan</Button>);
        const button = screen.getByRole('button', { name: 'Opslaan' });
        const sign = button.querySelector(SIGN);
        assert(sign);
        expect(sign.getAttribute('aria-hidden')).toBe('true');
        expect(sign.hasAttribute('role')).toBe(false);
        expect(sign.className).toContain('absolute');
        expect(button.textContent).toBe('Opslaan');
    });

    it('only rests when the button beside it is the busy one', () => {
        render(
            <Button aria-busy={false} aria-disabled>
                Verwijderen
            </Button>,
        );
        const button = screen.getByRole('button', { name: 'Verwijderen' });
        expect(button.querySelector(SIGN)).toBeNull();
        expect(button.className).toContain('opacity-45');
    });

    it('has no sign at rest', () => {
        render(<Button aria-disabled={false}>Opslaan</Button>);
        const button = screen.getByRole('button', { name: 'Opslaan' });
        expect(button.querySelector(SIGN)).toBeNull();
        expect(button.className).not.toMatch(/(?:^| )opacity-45/);
    });
});
