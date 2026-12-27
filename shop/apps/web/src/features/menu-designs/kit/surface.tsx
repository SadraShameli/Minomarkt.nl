import type { ReactNode } from 'react';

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
    return (
        <div
            className="relative shrink-0 overflow-hidden bg-kit-ground text-start font-sans text-[20px] leading-[1.5] font-normal tracking-normal text-kit-ink subpixel-antialiased [text-rendering:geometricprecision]"
            data-screen-format={format.key}
            data-screen-theme={theme}
            style={{ height: format.heightPx, width: format.widthPx }}
        >
            {children}
        </div>
    );
}
