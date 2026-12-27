import {
    Button,
    Checkbox,
    Container,
    Heading,
    Input,
    Label,
    Text,
    toast,
} from '@medusajs/ui';
import { useQuery } from '@tanstack/react-query';
import { type SubmitEvent, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Line } from '~/admin/components/customers/block';
import { NotRead } from '~/admin/components/not-read';
import { CALM_WHEN_WRONG } from '~/admin/components/settings/field-frame';
import { CUSTOMERS_KEY } from '~/admin/lib/customers/api';
import {
    type DataPreview,
    downloadData,
    type PersonToHandle,
    readPreview,
} from '~/admin/lib/customers/data-api';

import { ErasePerson } from './erase.tsx';
import { PrivacyRequests } from './requests.tsx';

interface FoundDataProps {
    readonly contact: string;
    readonly leaveOut: readonly string[];
    readonly onDone: () => void;
    readonly onLeaveOut: (ids: string[]) => void;
    readonly preview: DataPreview;
}

interface PersonDataProps {
    readonly contact: string;
    readonly found: ReturnType<typeof usePersonData>;
    readonly onDone: () => void;
}

function Downloads({
    isDisabled,
    person,
}: {
    readonly isDisabled: boolean;
    readonly person: PersonToHandle;
}) {
    const { t } = useTranslation('customers');
    const [isBusy, setIsBusy] = useState(false);

    async function download(type: 'html' | 'json'): Promise<void> {
        setIsBusy(true);
        try {
            const problem = await downloadData(person, type);
            if (problem !== null) {
                toast.warning(t('data.downloadFailed'));
            }
        } catch {
            toast.warning(t('data.downloadFailed'));
        } finally {
            setIsBusy(false);
        }
    }

    return (['html', 'json'] as const).map((type) => (
        <Button
            disabled={isDisabled}
            isLoading={isBusy}
            key={type}
            onClick={() => void download(type)}
            size="small"
            variant="secondary"
        >
            {t(`data.download.${type}`)}
        </Button>
    ));
}

function FoundData({
    contact,
    leaveOut,
    onDone,
    onLeaveOut,
    preview,
}: FoundDataProps) {
    const { t } = useTranslation('customers');
    const form = useId();
    const [isTicked, setIsTicked] = useState(false);
    const { hasAccount, name, orders, parts, samePhone } = preview;
    const isChecked = hasAccount || isTicked;
    const person = { contact, isChecked, leaveOut };

    return (
        <div className="divide-y">
            {!hasAccount && (
                <div className="flex flex-col gap-y-3 px-6 py-4">
                    <Text size="small">{t('data.callFirst')}</Text>
                    <div className="flex items-center gap-x-2">
                        <Checkbox
                            checked={isTicked}
                            id={`${form}-tick`}
                            onCheckedChange={(checked) =>
                                setIsTicked(checked === true)
                            }
                        />
                        <Label htmlFor={`${form}-tick`} size="small">
                            {t('data.checked')}
                        </Label>
                    </div>
                </div>
            )}
            {hasAccount && <Line>{t('data.compareFirst')}</Line>}
            <div className="px-6 py-4">
                <Heading level="h2">{name || t('people.noName')}</Heading>
                <ul className="mt-2">
                    {parts.map(({ count, title }) => (
                        <Text asChild key={title} size="small">
                            <li>
                                {title}: {count}
                            </li>
                        </Text>
                    ))}
                </ul>
            </div>
            {orders.length > 0 && (
                <fieldset className="px-6 py-4">
                    <Text asChild size="small" weight="plus">
                        <legend>{t('data.chooseOrders')}</legend>
                    </Text>
                    <ul className="mt-2 flex flex-col gap-y-2">
                        {orders.map((order) => (
                            <li
                                className="flex items-center gap-x-2"
                                key={order.id}
                            >
                                <Checkbox
                                    checked={!leaveOut.includes(order.id)}
                                    id={`${form}-${order.id}`}
                                    onCheckedChange={(checked) =>
                                        onLeaveOut(
                                            checked === true
                                                ? leaveOut.filter(
                                                      (id) => id !== order.id,
                                                  )
                                                : [...leaveOut, order.id],
                                        )
                                    }
                                />
                                <Label
                                    htmlFor={`${form}-${order.id}`}
                                    size="small"
                                >
                                    #{order.number} {order.name}
                                    {order.isOpen && ` · ${t('data.open')}`}
                                </Label>
                            </li>
                        ))}
                    </ul>
                </fieldset>
            )}
            {samePhone.length > 0 && (
                <Line>
                    {t('data.samePhone', {
                        orders: samePhone
                            .map((order) =>
                                `#${order.number} ${order.name}`.trim(),
                            )
                            .join(', '),
                    })}
                </Line>
            )}
            <div className="flex flex-col gap-y-2 px-6 py-4">
                <Text size="small" weight="plus">
                    {t('data.stays.title')}
                </Text>
                <ul className="list-disc pl-5">
                    {(
                        ['orders', 'refusals', 'services', 'backups'] as const
                    ).map((name) => (
                        <Text asChild key={name} size="small">
                            <li>{t(`data.stays.${name}`)}</li>
                        </Text>
                    ))}
                </ul>
            </div>
            <div className="flex flex-wrap gap-2 px-6 py-4">
                <Downloads isDisabled={!isChecked} person={person} />
                <ErasePerson
                    isDisabled={!isChecked}
                    onDone={onDone}
                    person={person}
                />
            </div>
        </div>
    );
}

function usePersonData(contact: string) {
    const [leaveOut, setLeaveOut] = useState<readonly string[]>([]);
    const query = useQuery({
        enabled: contact !== '',
        gcTime: 0,
        placeholderData: (last) => (contact === '' ? undefined : last),
        queryFn: () => readPreview(contact, leaveOut),
        queryKey: [...CUSTOMERS_KEY, 'data', contact, ...leaveOut],
    });
    return { leaveOut, query, setLeaveOut };
}

function PersonData({ contact, found, onDone }: PersonDataProps) {
    const { t } = useTranslation('customers');
    const { leaveOut, query, setLeaveOut } = found;
    const { data } = query;
    const preview =
        contact !== '' && data && !data.isWrong ? data.preview : null;
    const isNothing =
        preview !== null &&
        preview.parts.length === 0 &&
        preview.orders.length === 0;
    return (
        <>
            <div aria-live="polite">
                {query.isError && (
                    <NotRead className="px-6 py-4" query={query} />
                )}
                {contact !== '' && data?.isWrong && (
                    <Line>{t('data.wrong')}</Line>
                )}
                {isNothing && <Line>{t('data.nothing')}</Line>}
            </div>
            {preview !== null && !isNothing && (
                <FoundData
                    contact={contact}
                    key={contact}
                    leaveOut={leaveOut}
                    onDone={onDone}
                    onLeaveOut={setLeaveOut}
                    preview={preview}
                />
            )}
        </>
    );
}

export function GuestData({
    contact,
    onDone,
}: Pick<PersonDataProps, 'contact' | 'onDone'>) {
    const found = usePersonData(contact);
    return <PersonData contact={contact} found={found} onDone={onDone} />;
}

export function PersonDataTab() {
    const { t } = useTranslation('customers');
    const field = useId();
    const [typed, setTyped] = useState('');
    const [contact, setContact] = useState('');
    const found = usePersonData(contact);
    const { data, isFetching, setLeaveOut } = found;

    function search(event: SubmitEvent): void {
        event.preventDefault();
        setLeaveOut([]);
        setContact(typed.trim());
    }

    function finish(): void {
        setTyped('');
        setContact('');
        setLeaveOut([]);
    }

    return (
        <div className="flex flex-col gap-y-3">
            <Container className="divide-y p-0">
                <form
                    className="flex flex-col gap-2 px-6 py-4 md:flex-row md:items-end"
                    onSubmit={search}
                    role="search"
                >
                    <div className="flex flex-1 flex-col gap-y-2">
                        <Label htmlFor={field} size="small">
                            {t('data.field')}
                        </Label>
                        <Input
                            aria-invalid={data?.isWrong}
                            autoComplete="off"
                            className={CALM_WHEN_WRONG}
                            id={field}
                            onChange={({ target }) => setTyped(target.value)}
                            value={typed}
                        />
                    </div>
                    <Button
                        disabled={typed.trim() === ''}
                        isLoading={isFetching}
                        type="submit"
                    >
                        {t('data.search')}
                    </Button>
                </form>
                <PersonData contact={contact} found={found} onDone={finish} />
            </Container>
            <PrivacyRequests />
        </div>
    );
}
