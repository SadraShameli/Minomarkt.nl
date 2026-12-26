import { Button } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';

import type { PackageForStaff } from '../../../workflows/catalogue/read/read-packages.ts';
import { useCatalogueSave } from './catalogue-client.ts';
import { PACKAGES, SavedPackage } from './package-client.ts';
import { valuesOf } from './package-form.tsx';

const COPY = 'kopie';

export function copyOf(stored: PackageForStaff) {
    const { handle: _handle, status: _status, ...values } = valuesOf(stored);
    return {
        ...values,
        price: stored.price,
        publish_at: null,
        title: `${stored.package.title} (${COPY})`,
    };
}

interface CopyPackageProps {
    readonly onCopied: (id: string) => void;
    readonly stored: PackageForStaff;
}

export function CopyPackage({ onCopied, stored }: CopyPackageProps) {
    const { t } = useTranslation('catalogue');
    const { isSaving, save } = useCatalogueSave();

    async function copy(): Promise<void> {
        const made = await save({
            address: PACKAGES,
            body: copyOf(stored),
            title: t('packages.copy'),
        });
        if (made.isSaved) {
            onCopied(SavedPackage.parse(made.answer).productId);
        }
    }

    return (
        <Button
            isLoading={isSaving}
            onClick={() => void copy()}
            size="small"
            type="button"
            variant="secondary"
        >
            {t('packages.copy')}
        </Button>
    );
}
