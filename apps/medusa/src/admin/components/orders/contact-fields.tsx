import { Input, Label, Text } from '@medusajs/ui';
import { cleanPhone } from '@minomarkt/shared/phone';
import { ContactInput } from '@minomarkt/shared/shapes/people';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { CALM_WHEN_WRONG } from '~/admin/components/settings/field-frame';

const FIELDS = [
    { field: 'firstName', type: 'text' },
    { field: 'lastName', type: 'text' },
    { field: 'phone', type: 'tel' },
    { field: 'email', type: 'email' },
] as const;

type Field = (typeof FIELDS)[number]['field'];

export type ContactTexts = Readonly<Record<Field, string>>;

export function isOtherContact(
    one: ContactTexts,
    other: ContactTexts,
): boolean {
    return FIELDS.some(({ field }) => one[field] !== other[field]);
}

export function readContact(texts: ContactTexts) {
    const read = ContactInput.safeParse({
        ...texts,
        email: texts.email.trim() === '' ? null : texts.email,
    });
    const wrong = new Set<string>(
        read.success
            ? []
            : read.error.issues.map(({ path }) => String(path[0])),
    );
    if (cleanPhone(texts.phone) === null) {
        wrong.add('phone');
    }
    return { contact: wrong.size === 0 ? read.data : undefined, wrong };
}

export function ContactFields({
    onChange,
    texts,
}: {
    readonly onChange: (texts: ContactTexts) => void;
    readonly texts: ContactTexts;
}) {
    const id = useId();
    const [touched, setTouched] = useState<ReadonlySet<Field>>(new Set());
    const { t } = useTranslation('orders');
    const { wrong } = readContact(texts);
    return (
        <>
            {FIELDS.map(({ field, type }) => {
                const isWrong = touched.has(field) && wrong.has(field);
                return (
                    <div className="flex flex-col gap-y-2" key={field}>
                        <Label
                            htmlFor={`${id}-${field}`}
                            size="small"
                            weight="plus"
                        >
                            {t(`contact.${field}`)}
                        </Label>
                        <Input
                            aria-describedby={
                                isWrong ? `${id}-${field}-fault` : undefined
                            }
                            aria-invalid={isWrong}
                            className={CALM_WHEN_WRONG}
                            id={`${id}-${field}`}
                            onBlur={() =>
                                setTouched(
                                    (before) => new Set([...before, field]),
                                )
                            }
                            onChange={({ target }) =>
                                onChange({ ...texts, [field]: target.value })
                            }
                            type={type}
                            value={texts[field]}
                        />
                        {isWrong && (
                            <Text
                                id={`${id}-${field}-fault`}
                                role="alert"
                                size="small"
                                weight="plus"
                            >
                                {t('contact.wrong')}
                            </Text>
                        )}
                    </div>
                );
            })}
        </>
    );
}
