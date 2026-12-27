import { Text } from '@medusajs/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { askShop } from '../access/ask-shop.ts';

const PAGE_LINKS = '/globals/page-links';

const ContentAddress = z.object({ address: z.url({ protocol: /^https?$/ }) });

async function readContentAddress(): Promise<string> {
    const asked = await askShop('/admin/shop/content-link');
    if (!asked.isDone) {
        throw new Error('The address of the content could not be read');
    }
    return ContentAddress.parse(asked.answer).address;
}

export function ContentRow({ name }: { readonly name: string }) {
    const { t } = useTranslation('settings');
    const { data } = useQuery({
        queryFn: readContentAddress,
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
                        href={`${data}${PAGE_LINKS}`}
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
