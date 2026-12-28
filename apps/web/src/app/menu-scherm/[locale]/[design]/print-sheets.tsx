'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';

import type { DesignSettings, DesignValues } from '~/features/menu-designs';
import type {
    DesignKey,
    DesignScreen,
} from '~/features/menu-designs/designs/design';
import { DESIGNS } from '~/features/menu-designs/designs/registry';
import { PageFaultKind } from '~/features/menu-designs/files/design-page';
import type { ScreenTheme } from '~/features/menu-designs/format/screen-format';
import { Surface } from '~/features/menu-designs/kit/surface';
import type { MenuData } from '~/features/menu-designs/menu/menu-data';
import { indexMenu } from '~/features/menu-designs/menu/menu-index';
import { useInBrowser } from '~/lib/use-in-browser';

import { ReadyMark } from './ready-mark';

interface PrintSheetsProps {
    readonly asked: readonly string[];
    readonly designKey: DesignKey;
    readonly menu: MenuData;
    readonly theme: ScreenTheme;
    readonly values: DesignValues<DesignSettings>;
}

export function PrintSheets(props: PrintSheetsProps) {
    return useInBrowser() && <Sheets {...props} />;
}

function Sheets({ asked, designKey, menu, theme, values }: PrintSheetsProps) {
    const {
        format,
        MeasuredScreens,
        screens: makeScreens,
    } = DESIGNS[designKey];
    const locale = useLocale();
    const t = useTranslations('menuSheets');
    const source = useMemo(
        () => ({ menu: indexMenu(menu, { locale, sheets: t }), t, values }),
        [locale, menu, t, values],
    );
    const [measured, setMeasured] = useState<readonly DesignScreen[] | null>(
        null,
    );
    const known = useMemo(
        () => makeScreens?.(source) ?? null,
        [makeScreens, source],
    );
    const all = known ?? measured;
    const shown = (all ?? []).filter(({ key }) => asked.includes(key));
    const missing =
        all === null
            ? undefined
            : asked.find((key) => all.every((screen) => screen.key !== key));

    return (
        <>
            {MeasuredScreens && (
                <MeasuredScreens onScreens={setMeasured} source={source} />
            )}
            <ReadyMark
                fault={
                    missing === undefined
                        ? null
                        : { kind: PageFaultKind.Screen, name: missing }
                }
                isComplete={shown.length === asked.length}
            >
                {shown.map(({ content, key }) => (
                    <div className="not-last:break-after-page" key={key}>
                        <Surface format={format} theme={theme}>
                            {content}
                        </Surface>
                    </div>
                ))}
            </ReadyMark>
        </>
    );
}
