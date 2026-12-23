import { useCallback } from 'react';

import { FileType } from '~/scripts/menu-book-tv/format';

import { type QueryBinding, useBoardState } from './useBoardState';

const PRINT_TYPES_KEY = 'mino-tv-print';
const PDF_ONLY: readonly FileType[] = [FileType.Pdf];

const PRINT_TYPES_QUERY: QueryBinding<readonly FileType[]> = {
    param: 'print',
    encode: (types) => types.map(({ extension }) => extension).join(','),
    decode: (raw) => {
        const extensions = raw.split(',');
        const types = FileType.printable.filter(({ extension }) =>
            extensions.includes(extension),
        );

        return types.length > 0 ? types : null;
    },
};

export function usePrintTypes(): [
    readonly FileType[],
    (type: FileType) => void,
] {
    const [types, setTypes] = useBoardState(
        PDF_ONLY,
        PRINT_TYPES_QUERY,
        PRINT_TYPES_KEY,
    );
    const toggle = useCallback(
        (type: FileType) => {
            const next = FileType.printable.filter(
                (candidate) =>
                    types.includes(candidate) !== (candidate === type),
            );
            if (next.length > 0) {
                setTypes(next);
            }
        },
        [setTypes, types],
    );

    return [types, toggle];
}
