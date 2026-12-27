'use client';

import type { Locale } from '@minomarkt/shared/values/locale';
import { useLocale } from 'next-intl';
import type { MouseEvent, ReactNode } from 'react';

import { addressWithKey } from '~/features/order/kept-key';
import { languageSwitchUrl } from '~/lib/i18n/language-switch-url';
import { usePathname } from '~/lib/i18n/navigation';
import { switchLanguage } from '~/lib/i18n/switch-language';
import { cn } from '~/lib/utils';

function isPlain({ altKey, ctrlKey, metaKey, shiftKey }: MouseEvent): boolean {
    return !(altKey || ctrlKey || metaKey || shiftKey);
}

export function LanguageLink({
    children,
    className,
    onChoose,
    option,
}: {
    readonly children: ReactNode;
    readonly className: string;
    readonly onChoose?: () => void;
    readonly option: Locale;
}) {
    const locale = useLocale();
    const pathname = usePathname();

    const choose = (event: MouseEvent): void => {
        onChoose?.();
        if (isPlain(event)) {
            event.preventDefault();
            switchLanguage(locale, option, addressWithKey());
        }
    };

    return (
        <a
            aria-current={option === locale || undefined}
            className={cn(className, option === locale && 'font-extrabold')}
            href={languageSwitchUrl(
                { hash: '', pathname, search: '' },
                option,
            )}
            hrefLang={option}
            lang={option}
            onClick={choose}
            rel="nofollow"
        >
            {children}
        </a>
    );
}
