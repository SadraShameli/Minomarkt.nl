import { directionOf } from '@minomarkt/shared/values/locale';
import { useLocale } from 'next-intl';
import type { ReactNode } from 'react';

import type { MotionStyle } from '~/components/motion/timing';
import type {
    ScreenFormat,
    ScreenTheme,
} from '~/features/menu-designs/format/screen-format';

interface SurfaceProps {
    readonly children?: ReactNode;
    readonly format: ScreenFormat;
    readonly theme: ScreenTheme;
}

export function Surface({ children, format, theme }: SurfaceProps) {
    const locale = useLocale();
    const size: MotionStyle = {
        '--screen-height': `${format.heightPx}px`,
        '--screen-width': `${format.widthPx}px`,
    };

    return (
        <div
            className="bg-kit-ground text-kit-ink relative h-(--screen-height) w-(--screen-width) shrink-0 overflow-hidden text-start font-sans text-[20px] leading-[1.5] font-normal tracking-normal subpixel-antialiased [text-rendering:geometricprecision]"
            data-screen-format={format.key}
            data-screen-theme={theme}
            dir={directionOf(locale)}
            lang={locale}
            style={size}
        >
            {children}
        </div>
    );
}
