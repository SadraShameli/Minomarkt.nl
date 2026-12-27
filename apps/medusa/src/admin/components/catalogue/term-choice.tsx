import { Combobox } from '@medusajs/dashboard/components';
import type { TermKind } from '@minomarkt/shared/values/catalogue';

import { NotRead } from '../not-read.tsx';
import type { ControlProps } from '../settings/field-frame.tsx';
import { useTerms } from './catalogue-client.ts';

interface TermChoiceProps {
    readonly control: ControlProps;
    readonly kind: TermKind;
    readonly onChange: (termIds: string[]) => void;
    readonly termIds: readonly string[];
}

export function TermChoice({
    control,
    kind,
    onChange,
    termIds,
}: TermChoiceProps) {
    const known = useTerms();
    const { data = [] } = known;
    const terms = data.filter((term) => term.kind === kind);
    const isOfKind = (id: string): boolean =>
        terms.some((term) => term.id === id);
    return (
        <>
            <Combobox<string[]>
                {...control}
                disabled={data.length === 0}
                displayMode="chips"
                onChange={(chosen) =>
                    onChange([
                        ...termIds.filter((id) => !isOfKind(id)),
                        ...(chosen ?? []),
                    ])
                }
                options={terms.map(({ id, name }) => ({
                    label: name,
                    value: id,
                }))}
                value={termIds.filter(isOfKind)}
            />
            {known.isError && <NotRead query={known} />}
        </>
    );
}
