'use client';

import { explicitLocalePath } from '@minomarkt/shared/locale-path';
import {
    LANGUAGES,
    type Locale,
    LOCALES,
} from '@minomarkt/shared/values/locale';
import { useLocale, useTranslations } from 'next-intl';
import type { MouseEvent, ReactNode } from 'react';

import { addressWithKey } from '~/features/order/kept-key';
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
            href={explicitLocalePath(pathname, option)}
            hrefLang={option}
            lang={option}
            onClick={choose}
            rel="nofollow"
        >
            {children}
        </a>
    );
}

export function LanguageLinks({ className }: { readonly className?: string }) {
    const t = useTranslations('frame.language');

    return (
        <nav aria-label={t('title')} className={className}>
            <ul className="flex flex-wrap gap-x-space-14-16">
                {LOCALES.map((option) => (
                    <li key={option}>
                        <LanguageLink
                            className="flex min-h-touch items-center text-15-16"
                            option={option}
                        >
                            <span className="link-line">
                                {LANGUAGES[option].name}
                            </span>
                        </LanguageLink>
                    </li>
                ))}
            </ul>
        </nav>
    );
}
