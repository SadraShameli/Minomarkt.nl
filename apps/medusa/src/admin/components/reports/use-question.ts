import { useSearchParams } from 'react-router-dom';

export const FILE = 'bestand';

export function useQuestion() {
    const [parameters, setParameters] = useSearchParams();

    function change(values: Readonly<Record<string, string | null>>): void {
        const next = new URLSearchParams(parameters);
        for (const [name, value] of Object.entries(values)) {
            if (value === null || value === '') {
                next.delete(name);
            } else {
                next.set(name, value);
            }
        }
        setParameters(next, { replace: true });
    }

    return {
        asked: parameters,
        change,
        choose: (tab: string) => {
            const file = parameters.get(FILE);
            setParameters(file === null ? { tab } : { [FILE]: file, tab }, {
                replace: true,
            });
        },
        valueOf: (name: string, start = '') => parameters.get(name) ?? start,
    };
}

export type Question = ReturnType<typeof useQuestion>;
