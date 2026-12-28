import { Text } from '@medusajs/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { readFromShop } from '~/admin/components/access/read-shop';

const PAGE_LINKS = '/globals/page-links';

const ContentAddress = z.object({ address: z.url({ protocol: /^https?$/ }) });

export function ContentRow({ name }: { readonly name: string }) {
    const { t } = useTranslation('settings');
    const { data } = useQuery({
        queryFn: () => readFromShop('/admin/shop/content-link', ContentAddress),
        queryKey: ['shop', 'content-address'],
    });
    const title = t(`content.${name}.title`);
    return (
        <div className="flex flex-col gap-y-1">
            <Text size="small" weight="plus">
                {data === undefined ? (
                    title
                ) : (
                    <a
                        className="underline"
                        href={`${data.address}${PAGE_LINKS}`}
                        rel="noopener noreferrer"
                        target="_blank"
                    >
                        {title}
                    </a>
                )}
            </Text>
            <Text className="text-ui-fg-subtle" size="small">
                {t(`content.${name}.explanation`)}
            </Text>
        </div>
    );
}
