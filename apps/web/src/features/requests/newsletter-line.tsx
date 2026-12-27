import { NEWSLETTER_FIELD } from '@minomarkt/shared/newsletter-field';
import { FormKind } from '@minomarkt/shared/values/requests';
import { useTranslations } from 'next-intl';
import { type ComponentProps, type Ref, useId } from 'react';

import { Button } from '~/components/ui/button';
import { Spinner } from '~/components/ui/spinner';
import { cn } from '~/lib/utils';

import { HiddenFields } from './hidden-parts';
import { RequestField } from './request-field';

const LINE =
    'relative isolate grid grid-cols-[minmax(0,1fr)_auto] p-[5px] large-text:grid-cols-[minmax(0,1fr)] large-text:gap-3.5';

const EDGE =
    'before:absolute before:inset-x-0 before:top-0 before:-z-1 before:h-[calc(var(--spacing-size-44-50)+10px)] before:rounded-pill before:border-2 before:border-primary-700 before:bg-white before:transition-[border-color] has-[[data-slot=input]:hover]:before:border-primary-800 has-[[data-slot=input]:focus-visible]:before:field-focus has-[[data-slot=input][aria-invalid=true]]:before:border-3 has-[[data-slot=input][aria-invalid=true]]:before:border-primary-700';

const INPUT =
    '[&_[data-slot=field]]:contents [&_[data-slot=input]]:h-size-44-50 [&_[data-slot=input]]:rounded-pill [&_[data-slot=input]]:border-2 [&_[data-slot=input]]:border-transparent [&_[data-slot=input]]:outline-none';

const FAULT =
    '[&_[data-slot=field-error]]:col-span-full [&_[data-slot=field-error]]:mt-0 [&_[data-slot=field-error]]:items-center [&_[data-slot=field-error]]:gap-space-9-10 [&_[data-slot=field-error]]:pt-space-17-19 [&_[data-slot=field-error]]:text-16-17 [&_[data-slot=field-error]]:text-primary-800';

type FieldProps = Pick<
    ComponentProps<typeof RequestField>,
    'fieldRef' | 'hasFocus' | 'onChange' | 'value'
>;

type FormProps = Pick<
    ComponentProps<'form'>,
    'action' | 'onFocus' | 'onPointerEnter' | 'onSubmit' | 'ref'
>;

interface NewsletterLineProps extends FieldProps, FormProps {
    readonly error?: string | undefined;
    readonly isSending: boolean;
    readonly onBlur?: () => void;
    readonly trap: Ref<HTMLInputElement>;
}

export function NewsletterLine({
    error,
    fieldRef,
    hasFocus,
    isSending,
    onBlur = () => undefined,
    onChange,
    trap,
    value,
    ...form
}: NewsletterLineProps) {
    const t = useTranslations('requests');
    const id = useId();

    return (
        <form
            {...form}
            aria-busy={isSending}
            className={cn(LINE, EDGE, INPUT, FAULT)}
            noValidate
        >
            <HiddenFields form={FormKind.Newsletter} trap={trap} />
            <RequestField
                error={error}
                field={NEWSLETTER_FIELD}
                fieldRef={fieldRef}
                hasFocus={hasFocus}
                id={`${id}-${NEWSLETTER_FIELD.name}`}
                onBlur={onBlur}
                onChange={onChange}
                value={value}
            />
            <Button
                aria-disabled={isSending}
                className="col-start-2 row-start-1 h-size-44-50 px-space-20-24 text-16-17 max-[350px]:px-2.5 large-text:col-auto large-text:row-auto large-text:-mx-[5px]"
                type="submit"
                variant="dark"
            >
                {isSending && <Spinner className="size-[1em] border-2" />}
                {t('send.newsletter')}
            </Button>
        </form>
    );
}
