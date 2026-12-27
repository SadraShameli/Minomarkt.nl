import { Button, Text } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';

interface PagesProps {
    readonly onPage: (page: number) => void;
    readonly page: number;
    readonly perPage: number;
    readonly total: number;
}

export function Pages({ onPage, page, perPage, total }: PagesProps) {
    const { t } = useTranslation('customers');
    const last = Math.max(1, Math.ceil(total / perPage));
    return last === 1 ? null : (
        <nav
            aria-label={t('pages.label')}
            className="flex items-center justify-end gap-x-2 px-6 py-4"
        >
            <Text size="small">{t('pages.of', { last, page })}</Text>
            <Button
                disabled={page <= 1}
                onClick={() => onPage(page - 1)}
                size="small"
                variant="secondary"
            >
                {t('pages.previous')}
            </Button>
            <Button
                disabled={page >= last}
                onClick={() => onPage(page + 1)}
                size="small"
                variant="secondary"
            >
                {t('pages.next')}
            </Button>
        </nav>
    );
}
