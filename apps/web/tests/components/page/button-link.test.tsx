import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ButtonLink } from '~/components/page/button-link';
import { Button } from '~/components/ui/button';

afterEach(cleanup);

describe('a link that looks like a button', () => {
    it.each([undefined, 'a'] as const)(
        'is read out as a link, made with %s',
        (as) => {
            render(
                <ButtonLink {...(as && { as })} href="/menu/">
                    Bekijk menu
                </ButtonLink>,
            );
            const link = screen.getByRole('link', { name: 'Bekijk menu' });
            expect(link.getAttribute('href')).toBe('/menu/');
            expect(link.hasAttribute('role')).toBe(false);
            expect(screen.queryByRole('button')).toBeNull();
        },
    );

    it('looks like the button of the same kind', () => {
        render(
            <>
                <Button className="px-4" size="bar" variant="dark">
                    Knop
                </Button>
                <ButtonLink
                    className="px-4"
                    href="/menu/"
                    size="bar"
                    variant="dark"
                >
                    Link
                </ButtonLink>
            </>,
        );
        const button = screen.getByRole('button');
        const link = screen.getByRole('link');
        expect(link.classList.value).toBe(button.classList.value);
        expect(Object.fromEntries(Object.entries(link.dataset))).toEqual(
            Object.fromEntries(Object.entries(button.dataset)),
        );
    });
});
