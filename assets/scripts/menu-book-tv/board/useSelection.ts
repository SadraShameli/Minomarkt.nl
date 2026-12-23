import { useCallback, useMemo } from 'react';

import { type QueryBinding, useBoardState } from './useBoardState';

const NOTHING: ReadonlySet<string> = new Set();

const SELECTION_QUERY: QueryBinding<ReadonlySet<string>> = {
    param: 'selection',
    encode: (selection) => Array.from(selection).sort().join(','),
    decode: (raw) => new Set(raw.split(',').filter(Boolean)),
};

export interface Selection {
    readonly ids: ReadonlySet<string>;
    readonly add: (ids: readonly string[]) => void;
    readonly remove: (ids: readonly string[]) => void;
    readonly clear: () => void;
}

export function useSelection(changed: () => void): Selection {
    const [ids, setIds] = useBoardState(NOTHING, SELECTION_QUERY);
    const replace = useCallback(
        (next: ReadonlySet<string>) => {
            changed();
            setIds(next);
        },
        [changed, setIds],
    );

    return useMemo(
        () => ({
            add: (added) => replace(new Set([...ids, ...added])),
            clear: () => replace(NOTHING),
            ids,
            remove: (removed) =>
                replace(
                    new Set(
                        Array.from(ids).filter((id) => !removed.includes(id)),
                    ),
                ),
        }),
        [ids, replace],
    );
}
