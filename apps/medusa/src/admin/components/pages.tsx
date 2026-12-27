import { Table } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';

interface PagesProps {
    readonly isAlwaysShown?: boolean;
    readonly onPage: (page: number) => void;
    readonly page: number;
    readonly perPage: number;
    readonly total: number;
}

export function usePageWords() {
    const { t } = useTranslation('translation');
    return {
        next: t('general.next'),
        of: t('general.of'),
        pages: t('general.pages'),
        prev: t('general.prev'),
        results: t('general.results'),
    };
}

export function Pages({
    isAlwaysShown = false,
    onPage,
    page,
    perPage,
    total,
}: PagesProps) {
    const words = usePageWords();
    const last = Math.max(1, Math.ceil(total / perPage));
    return last === 1 && !isAlwaysShown ? null : (
        <Table.Pagination
            canNextPage={page < last}
            canPreviousPage={page > 1}
            count={total}
            nextPage={() => onPage(page + 1)}
            pageCount={last}
            pageIndex={page - 1}
            pageSize={perPage}
            previousPage={() => onPage(page - 1)}
            translations={words}
        />
    );
}
