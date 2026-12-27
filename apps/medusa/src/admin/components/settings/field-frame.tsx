import { Label, Text } from '@medusajs/ui';
import { type ReactNode, useId } from 'react';
import { useTranslation } from 'react-i18next';

export const CALM_WHEN_WRONG =
    'aria-[invalid=true]:!shadow-borders-base invalid:!shadow-borders-base';

export function labelIdOf(id: string): string {
    return `${id}-label`;
}

export interface ControlProps {
    readonly 'aria-describedby': string | undefined;
    readonly 'aria-invalid': boolean;
    readonly id: string;
}

interface FieldFrameProps {
    readonly children: (control: ControlProps) => ReactNode;
    readonly hint?: ReactNode;
    readonly isBeside?: boolean;
    readonly isEmpty: boolean;
    readonly isWrong: boolean;
    readonly label?: string;
    readonly textKey: string;
}

export function FieldFrame({
    children,
    hint,
    isBeside = false,
    isEmpty,
    isWrong,
    label: ownLabel,
    textKey,
}: FieldFrameProps) {
    const id = useId();
    const { t } = useTranslation('settings');
    const explanation = hint ?? t(`${textKey}.hint`, { defaultValue: '' });
    const hintId = explanation ? `${id}-hint` : null;
    const faultId = isWrong ? `${id}-fault` : null;
    const label = (
        <Label htmlFor={id} id={labelIdOf(id)} size="small" weight="plus">
            {ownLabel ?? t(`${textKey}.label`)}
        </Label>
    );
    const control = children({
        'aria-describedby':
            [hintId, faultId].filter(Boolean).join(' ') || undefined,
        'aria-invalid': isWrong,
        id,
    });
    return (
        <div className="flex flex-col gap-y-2">
            {isBeside ? (
                <div className="flex items-center gap-x-3">
                    {control}
                    {label}
                </div>
            ) : (
                <>
                    {label}
                    {control}
                </>
            )}
            {hintId !== null && (
                <Text asChild className="text-ui-fg-subtle" size="small">
                    <div id={hintId}>{explanation}</div>
                </Text>
            )}
            {faultId !== null && (
                <Text id={faultId} role="alert" size="small" weight="plus">
                    {t([
                        ...(isEmpty
                            ? (['faults.required'] as const)
                            : ([`${textKey}.fault`] as const)),
                        'faults.invalid',
                    ])}
                </Text>
            )}
        </div>
    );
}
