import { Button, Text, toast } from '@medusajs/ui';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { askShop } from '~/admin/components/access/ask-shop';

import { dishAddress } from './catalogue-client';

const Preview = z.object({ address: z.url({ protocol: /^https?$/ }) });

async function readPreview(productId: string): Promise<string | null> {
    try {
        const asked = await askShop(`${dishAddress(productId)}/preview`, {
            method: 'POST',
        });
        return asked.isDone ? Preview.parse(asked.answer).address : null;
    } catch {
        return null;
    }
}

export function PreviewButton({ productId }: { readonly productId: string }) {
    const [isOpening, setIsOpening] = useState(false);
    const hintId = useId();
    const { t } = useTranslation('catalogue');

    async function open(): Promise<void> {
        const tab = window.open('', '_blank');
        if (tab === null) {
            toast.warning(t('preview.blocked'));
            return;
        }
        tab.opener = null;
        setIsOpening(true);
        const address = await readPreview(productId);
        setIsOpening(false);
        if (address === null) {
            tab.close();
            toast.warning(t('access:problems.general'));
            return;
        }
        tab.location.replace(address);
    }

    return (
        <div className="flex flex-col items-start gap-y-1">
            <Button
                aria-describedby={hintId}
                isLoading={isOpening}
                onClick={() => void open()}
                size="small"
                type="button"
                variant="secondary"
            >
                {t('preview.open')}
            </Button>
            <Text className="text-ui-fg-subtle" id={hintId} size="small">
                {t('preview.hint')}
            </Text>
        </div>
    );
}
