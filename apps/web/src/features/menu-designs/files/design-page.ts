import type { Locale } from '@minomarkt/shared/values/locale';
import * as z from 'zod';

import { ScreenTheme } from '~/features/menu-designs/format/screen-format';
import { routes } from '~/lib/routes';

const BETWEEN_SCREENS = ',';
const AFTER_KIND = ':';

export const PageFaultKind = { Photo: 'photo', Screen: 'screen' } as const;

export type PageFaultKind = (typeof PageFaultKind)[keyof typeof PageFaultKind];

export interface PageFault {
    readonly kind: PageFaultKind;
    readonly name: string;
}

export interface AskedPage {
    readonly address: string;
    readonly locale: Locale;
    readonly screens: readonly string[];
    readonly theme: ScreenTheme;
}

const AskedScreens = z
    .string()
    .transform((keys) => [
        ...new Set(keys.split(BETWEEN_SCREENS).filter(Boolean)),
    ])
    .pipe(z.array(z.string()).min(1));

export const PageQuestion = z.object({
    screens: AskedScreens,
    theme: z.enum(ScreenTheme),
});

export function designPagePath({
    address,
    locale,
    screens,
    theme,
}: AskedPage): string {
    const question = new URLSearchParams({
        screens: screens.join(BETWEEN_SCREENS),
        theme,
    });
    return `${routes.menuDesign(address, locale)}?${question}`;
}

export function writeFault({ kind, name }: PageFault): string {
    return `${kind}${AFTER_KIND}${name}`;
}

export function readFault(text: string): PageFault | null {
    const kind = Object.values(PageFaultKind).find((one) =>
        text.startsWith(`${one}${AFTER_KIND}`),
    );
    return kind === undefined
        ? null
        : { kind, name: text.slice(kind.length + AFTER_KIND.length) };
}
