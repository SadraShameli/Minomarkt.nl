'use client';

import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import { useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { Icon, IconName } from '~/components/icons';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { Button } from '~/components/ui/button';

import { entryOfAddress } from './schema';

const ACTIONS =
    'mt-auto flex min-h-size-48 flex-wrap items-center gap-space-10 max-desktop:[&_[data-slot=button]]:px-4 max-desktop:[&_[data-slot=button]]:text-[15px]';

interface AddressCardProps {
    readonly address: MedusaAddress;
    readonly isBusy: boolean;
    readonly onEdit: () => void;
    readonly onMakeDefault: () => void;
    readonly onRemove: () => void;
}

function linesOf(address: MedusaAddress): readonly string[] {
    const entry = entryOfAddress(address);
    return [
        `${entry.firstName} ${entry.lastName}`,
        entry.company,
        `${entry.street} ${entry.number}`,
        `${entry.postcode} ${entry.city}`,
        entry.phone,
    ]
        .map((line) => line.trim())
        .filter(Boolean);
}

export function AddressCard({
    address,
    isBusy,
    onEdit,
    onMakeDefault,
    onRemove,
}: AddressCardProps) {
    const questionId = useId();
    const remove = useRef<HTMLButtonElement>(null);
    const keep = useRef<HTMLButtonElement>(null);
    const [isAsking, setIsAsking] = useState(false);
    const lines = linesOf(address);
    const name = address.address_name || lines[0] || 'Adres';

    const ask = (isShown: boolean): void => {
        flushSync(() => setIsAsking(isShown));
        (isShown ? keep : remove).current?.focus();
    };

    return (
        <Enter
            className="flex flex-col rounded-[24px] bg-white px-5 py-[18px] desktop:rounded-[32px] desktop:px-8 desktop:pt-[30px] desktop:pb-7"
            effect={EntranceEffect.Card}
            render={<li />}
        >
            <div className="flex min-h-size-48 items-center gap-space-14">
                <h3 className="-mb-[0.12em] line-clamp-2 min-w-0 pb-[0.12em] text-[23px] leading-[1.05] font-extrabold tracking-[-0.02em] wrap-anywhere desktop:text-[28px]">
                    {name}
                </h3>
                {address.is_default_shipping && (
                    <span className="text-16 font-bold text-primary-700">
                        Standaard
                    </span>
                )}
                <Button
                    aria-label={`Verwijder adres: ${name}`}
                    className="-mr-space-12 ml-auto size-size-48 hover:bg-primary-100 [&_svg]:size-size-24"
                    onClick={() => ask(true)}
                    ref={remove}
                    size="icon-xs"
                    variant="destructive"
                >
                    <Icon name={IconName.Trash} />
                </Button>
            </div>
            <address className="mt-1 mb-4 grid text-[16px] wrap-anywhere desktop:mt-2 desktop:mb-6 desktop:text-[19px]">
                {lines.map((line, place) => (
                    <span key={place}>{line}</span>
                ))}
            </address>
            {isAsking ? (
                <div
                    aria-labelledby={questionId}
                    className={ACTIONS}
                    role="group"
                >
                    <strong
                        className="mr-auto text-20 font-bold max-desktop:w-full"
                        id={questionId}
                    >
                        Adres verwijderen?
                    </strong>
                    <Button
                        onClick={() => ask(false)}
                        ref={keep}
                        size="sm"
                        variant="secondary"
                    >
                        Annuleren
                    </Button>
                    <Button
                        aria-disabled={isBusy}
                        onClick={onRemove}
                        size="sm"
                        variant="dark"
                    >
                        Verwijderen
                    </Button>
                </div>
            ) : (
                <div className={ACTIONS}>
                    <Button
                        aria-label={`Bewerk adres: ${name}`}
                        onClick={onEdit}
                        size="sm"
                        variant="dark"
                    >
                        Bewerken
                    </Button>
                    {!address.is_default_shipping && (
                        <Button
                            aria-disabled={isBusy}
                            aria-label={`Maak ${name} het standaardadres`}
                            onClick={onMakeDefault}
                            size="sm"
                            variant="secondary"
                        >
                            Maak standaard
                        </Button>
                    )}
                </div>
            )}
        </Enter>
    );
}
