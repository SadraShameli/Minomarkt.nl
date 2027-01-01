import { useTranslations } from 'next-intl';

import { OrderPageLink } from '~/components/page/order-page-link';
import { cn } from '~/lib/utils';

import { ACCOUNT_HEADING } from './account-looks';

export function AccountEmpty({ title }: { readonly title: string }) {
    const t = useTranslations('account.frame');

    return (
        <div className="grid justify-items-center gap-5 py-space-26-32 text-center desktop:gap-8">
            <h2 className={cn(ACCOUNT_HEADING, 'text-balance')}>{title}</h2>
            <OrderPageLink className="w-full desktop:w-auto">
                {t('order')}
            </OrderPageLink>
        </div>
    );
}
