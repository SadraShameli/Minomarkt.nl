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
    const change = useCallback(
        (next: (past: ReadonlySet<string>) => ReadonlySet<string>) => {
            changed();
            setIds(next);
        },
        [changed, setIds],
    );

    return useMemo(
        () => ({
            add: (added) => change((past) => new Set([...past, ...added])),
            clear: () => change(() => NOTHING),
            ids,
            remove: (removed) =>
                change(
                    (past) =>
                        new Set(
                            Array.from(past).filter(
                                (id) => !removed.includes(id),
                            ),
                        ),
                ),
        }),
        [change, ids],
    );
}
