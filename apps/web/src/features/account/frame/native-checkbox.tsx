import type { ReactNode } from 'react';

export function NativeCheckbox({
    children,
    isChecked,
    name,
    value,
}: {
    readonly children: ReactNode;
    readonly isChecked: boolean;
    readonly name: string;
    readonly value?: string;
}) {
    return (
        <label className="flex min-h-touch items-center gap-space-14 text-18 font-bold not-noscript:hidden">
            <input
                className="size-size-28 flex-none accent-primary-950"
                defaultChecked={isChecked}
                name={name}
                type="checkbox"
                value={value}
            />
            <span>{children}</span>
        </label>
    );
}
