import { Fragment } from 'react';

import { cn } from '~/lib/utils';

import type { Fact, FactValue } from '~/features/menu-designs/menu/fact';
import { word } from '~/features/menu-designs/words';

const SEPARATOR = ' · ';

const eitherOf = new Intl.ListFormat('nl', { type: 'disjunction' });

function sharedEnd(names: readonly string[]): string {
    const words = names.map((name) => name.split(' '));
    const last = words[0]?.at(-1);
    return names.length > 1 &&
        last !== undefined &&
        words.every((parts) => parts.length > 1 && parts.at(-1) === last)
        ? ` ${last}`
        : '';
}

function joinNames(names: readonly string[]): string {
    const end = sharedEnd(names);
    return `${eitherOf.format(names.map((name) => name.slice(0, name.length - end.length)))}${end}`;
}

function inOneLine(values: readonly FactValue[]): FactValue[] {
    const free = values.filter(({ surcharge }) => surcharge === '');
    const paid = values.filter(({ surcharge }) => surcharge !== '');
    return free.length === 0
        ? paid
        : [
              {
                  label: joinNames(free.map(({ label }) => label)),
                  surcharge: '',
              },
              ...paid,
          ];
}

export function FactValues({
    values,
}: {
    readonly values: readonly FactValue[];
}) {
    return values.map(({ label, surcharge }, index) => (
        <Fragment key={label}>
            {index > 0 && SEPARATOR}
            {surcharge === '' ? (
                label
            ) : (
                <span className="whitespace-nowrap">
                    {word('price_extra', label, surcharge)}
                </span>
            )}
        </Fragment>
    ));
}

export function Facts({
    facts,
    isInline = false,
}: {
    readonly facts: readonly Fact[];
    readonly isInline?: boolean;
}) {
    const shown = facts.filter(({ values }) => values.length > 0);
    if (shown.length === 0) {
        return null;
    }

    return (
        <div
            className={cn(
                'items-baseline',
                isInline
                    ? 'flex gap-[calc(14*var(--kit-fit-unit))]'
                    : 'mt-auto grid grid-cols-[auto_1fr] gap-x-[calc(20*var(--kit-fit-unit))] gap-y-[calc(14*var(--kit-fit-unit))] rounded-[calc(24*var(--kit-fit-unit))] bg-kit-tint px-[calc(32*var(--kit-fit-unit))] py-[calc(26*var(--kit-fit-unit))]',
            )}
            data-slot="facts"
        >
            {shown.map(({ label, values }) => (
                <Fragment key={label}>
                    <span className="text-[length:max(var(--kit-letter-min),calc(22*var(--kit-fit-unit)))] font-bold text-kit-heading">
                        {label}
                    </span>
                    <span
                        className={cn(
                            isInline
                                ? 'text-[length:max(var(--kit-letter-min),calc(22*var(--kit-fit-unit)))] leading-[1.3] font-semibold text-kit-quiet'
                                : 'text-[length:max(var(--kit-letter-min),calc(26*var(--kit-fit-unit)))] leading-[1.3] font-medium text-kit-ink',
                        )}
                    >
                        <FactValues values={inOneLine(values)} />
                    </span>
                </Fragment>
            ))}
        </div>
    );
}
