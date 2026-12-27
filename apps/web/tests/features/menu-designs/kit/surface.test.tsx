import { Locale } from '@minomarkt/shared/values/locale';
import { withMessages } from '@minomarkt/web/tests/with-messages';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { DESIGNS } from '~/features/menu-designs/designs/registry';
import { ScreenTheme } from '~/features/menu-designs/format/screen-format';
import { Surface } from '~/features/menu-designs/kit/surface';

const CASES = Object.values(DESIGNS).flatMap((design) =>
    Object.values(ScreenTheme).map((theme) => ({
        design,
        name: design.key,
        theme,
    })),
);

describe('Surface', () => {
    it.each(CASES)(
        'gives $name its own size on $theme ground',
        ({ design: { format }, theme }) => {
            const { container } = render(
                <Surface format={format} theme={theme} />,
            );
            const surface = container.firstElementChild as HTMLElement;
            expect(surface.style.getPropertyValue('--screen-width')).toBe(
                `${format.widthPx}px`,
            );
            expect(surface.style.getPropertyValue('--screen-height')).toBe(
                `${format.heightPx}px`,
            );
            expect(surface.className).toContain(
                'h-(--screen-height) w-(--screen-width)',
            );
            expect(surface.dataset.screenFormat).toBe(format.key);
            expect(surface.dataset.screenTheme).toBe(theme);
        },
    );

    it.each([
        [Locale.Persian, 'rtl'],
        [Locale.Polish, 'ltr'],
    ])('stands in the direction of %s', (locale, direction) => {
        const { container } = render(
            withMessages(
                locale,
                <Surface
                    format={DESIGNS.creme.format}
                    theme={ScreenTheme.Light}
                />,
            ),
        );
        const surface = container.querySelector('[data-screen-format]');
        expect(surface?.getAttribute('dir')).toBe(direction);
        expect(surface?.getAttribute('lang')).toBe(locale);
    });
});
