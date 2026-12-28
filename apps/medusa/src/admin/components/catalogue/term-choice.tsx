import { Combobox } from '@medusajs/dashboard/components';
import type { TermKind } from '@minomarkt/shared/values/catalogue';

import { NotRead } from '~/admin/components/not-read';
import type { ControlProps } from '~/admin/components/settings/field-frame';
import { hasFailed } from '~/admin/lib/fresh';

import { useTerms } from './catalogue-client';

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
            {hasFailed(known) && <NotRead query={known} />}
        </>
    );
}
