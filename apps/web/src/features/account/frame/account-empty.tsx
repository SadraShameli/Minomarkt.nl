import { useTranslations } from 'next-intl';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { SplitTitle } from '~/components/motion/split-title';
import { OrderPageLink } from '~/components/page/order-page-link';
import { cn } from '~/lib/utils';

import { ACCOUNT_HEADING } from './account-frame';

export function AccountEmpty({ title }: { readonly title: string }) {
    const t = useTranslations('account.frame');

    return (
        <div className="grid justify-items-center gap-5 py-space-26-32 text-center desktop:gap-8">
            <SplitTitle className={cn(ACCOUNT_HEADING, 'text-balance')}>
                {title}
            </SplitTitle>
            <Enter
                effect={EntranceEffect.Rise}
                render={<OrderPageLink className="w-full desktop:w-auto" />}
            >
                {t('order')}
            </Enter>
        </div>
    );
}
