'use client';

import { LANGUAGES, LOCALES } from '@minomarkt/shared/values/locale';
import { ChevronDown } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '~/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { addressWithKey } from '~/features/order/kept-key';
import { switchLanguage } from '~/lib/i18n/switch-language';
import { cn } from '~/lib/utils';

export function LanguagePicker({ className }: { readonly className?: string }) {
    const t = useTranslations('frame.language');
    const locale = useLocale();

    return (
        <DropdownMenu modal={false}>
            <DropdownMenuTrigger
                aria-label={t('current', { language: LANGUAGES[locale].name })}
                className={cn(
                    'h-size-44-52 gap-1 px-space-11-12 text-16-17 noscript:hidden',
                    className,
                )}
                render={<Button size="none" variant="ghost" />}
            >
                <span className="uppercase">{locale}</span>
                <ChevronDown aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={12}>
                <DropdownMenuRadioGroup value={locale}>
                    {LOCALES.map((option) => (
                        <DropdownMenuRadioItem
                            key={option}
                            lang={option}
                            onClick={() => {
                                switchLanguage(
                                    locale,
                                    option,
                                    addressWithKey(),
                                );
                            }}
                            value={option}
                        >
                            {LANGUAGES[option].name}
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
