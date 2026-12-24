import clsx from 'clsx';

import type { Fact, FactValue } from '~/scripts/menu-book-tv/menu';

import { FactValues } from './FactValues';

const LIST = new Intl.ListFormat('nl', { type: 'disjunction' });

function sharedSuffix(values: readonly string[]): string {
    const words = values.map((value) => value.split(' '));
    const last = words[0]?.at(-1);
    return values.length > 1 &&
        last !== undefined &&
        words.every((parts) => parts.length > 1 && parts.at(-1) === last)
        ? ` ${last}`
        : '';
}

function inOneLine(values: readonly FactValue[]): FactValue[] {
    const free = values.filter(({ surcharge }) => surcharge === '');
    const paid = values.filter(({ surcharge }) => surcharge !== '');

    return free.length === 0
        ? paid
        : [
              {
                  label: formatValues(free.map(({ label }) => label)),
                  surcharge: '',
              },
              ...paid,
          ];
}

function formatValues(values: readonly string[]): string {
    const suffix = sharedSuffix(values);
    const stems = values.map((value) =>
        suffix ? value.slice(0, -suffix.length) : value,
    );
    return `${LIST.format(stems)}${suffix}`;
}

export function Facts({
    facts,
    inline = false,
    note = '',
}: {
    facts: readonly Fact[];
    inline?: boolean;
    note?: string;
}) {
    const shown = facts.filter((fact) => fact.values.length > 0);
    if (shown.length === 0 && note === '') {
        return null;
    }

    return (
        <div
            className={clsx('mino-tv-facts', inline && 'mino-tv-facts--inline')}
        >
            {shown.map((fact) => (
                <FactRow fact={fact} key={fact.label} />
            ))}
            {note !== '' && <p className="mino-tv-facts__note">{note}</p>}
        </div>
    );
}

function FactRow({ fact }: { fact: Fact }) {
    return (
        <>
            <span className="mino-tv-facts__label">{fact.label}</span>
            <span className="mino-tv-facts__value">
                <FactValues values={inOneLine(fact.values)} />
            </span>
        </>
    );
}
