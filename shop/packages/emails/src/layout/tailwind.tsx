import type { ReactNode } from 'react';
import { pixelBasedPreset, Tailwind } from 'react-email';

import { colorsAsTheme } from '@minomarkt/theme/colors';

const COLORS = colorsAsTheme();

const CONFIG = {
    presets: [pixelBasedPreset],
    theme: {
        extend: {
            fontFamily: { mail: 'Gabarito, Arial, Helvetica, sans-serif' },
            screens: { phone: { raw: '(max-width: 480px)' } },
        },
    },
};

export function MailTailwind({ children }: { children: ReactNode }) {
    return (
        <Tailwind config={CONFIG} theme={COLORS}>
            {children}
        </Tailwind>
    );
}
