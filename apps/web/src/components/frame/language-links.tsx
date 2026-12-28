'use client';

import { hasOnlyFixedWords } from '@minomarkt/shared/address-words';
import { explicitLocalePath } from '@minomarkt/shared/locale-path';
import type { Locale } from '@minomarkt/shared/values/locale';
import { useLocale } from 'next-intl';
import { type MouseEvent, type ReactNode, useState } from 'react';

import { addressWithKey } from '~/features/order/kept-key';
import { usePathname } from '~/lib/i18n/navigation';
import { pageInLanguage, switchLanguage } from '~/lib/i18n/switch-language';
import { askBeforeLeaving } from '~/lib/leaving';
import { routes } from '~/lib/routes';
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
    const [reached, setReached] = useState({ address: '', pathname });

    const reach = (): void => {
        setReached({
            address: pageInLanguage(addressWithKey(), option),
            pathname,
        });
    };

    const choose = (event: MouseEvent): void => {
        onChoose?.();
        if (isPlain(event) && option !== locale) {
            event.preventDefault();
            const address = addressWithKey();
            askBeforeLeaving(pageInLanguage(address, option), () => {
                switchLanguage(address, option);
            });
        }
    };

    return (
        <a
            aria-current={option === locale || undefined}
            className={cn(className, option === locale && 'font-extrabold')}
            href={
                reached.address !== '' && reached.pathname === pathname
                    ? reached.address
                    : explicitLocalePath(
                          hasOnlyFixedWords(pathname) ? pathname : routes.home,
                          option,
                      )
            }
            hrefLang={option}
            lang={option}
            onClick={choose}
            onFocus={reach}
            onPointerEnter={reach}
            rel="nofollow"
        >
            {children}
        </a>
    );
}
