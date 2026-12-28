import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { PlainLink } from '~/components/page/plain-link';
import { buttonVariants } from '~/components/ui/button';
import { routes } from '~/lib/routes';
import { cn } from '~/lib/utils';

import { SEARCH_OPENER_MARK } from './opener-mark';

export function SearchOpener({ className }: { readonly className?: string }) {
    const t = useTranslations('search');

    return (
        <PlainLink
            className={cn(
                'flex h-14 items-center gap-1.5 rounded-pill bg-white p-1.5 ps-space-16-18 text-primary-950 desktop:h-15 desktop:ps-5.5 narrow:ps-4.5',
                className,
            )}
            href={routes.search}
            {...{ [SEARCH_OPENER_MARK]: '' }}
        >
            <Search className="size-size-22-24 flex-none" />
            <span className="min-w-0 flex-1 truncate px-1 text-[16px] font-medium desktop:px-2 desktop:text-[17px] narrow:text-[17px]">
                {t('findDish')}
            </span>
            <span
                className={cn(
                    buttonVariants({ variant: 'dark' }),
                    'h-size-44-50 flex-none px-space-16-20 text-16-17 max-[380px]:px-[13px] desktop:h-12 desktop:px-5.5 desktop:text-[17px]',
                )}
            >
                {t('action')}
            </span>
        </PlainLink>
    );
}
