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
        ({ design: { format, screens }, theme }) => {
            const { container } = render(
                <Surface format={format} theme={theme}>
                    {screens()[0]?.content}
                </Surface>,
            );
            const surface = container.firstElementChild as HTMLElement;
            expect(surface.style.width).toBe(`${format.widthPx}px`);
            expect(surface.style.height).toBe(`${format.heightPx}px`);
            expect(surface.dataset.screenFormat).toBe(format.key);
            expect(surface.dataset.screenTheme).toBe(theme);
        },
    );
});
