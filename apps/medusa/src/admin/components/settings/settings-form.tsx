import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, Container, Heading, Text, toast } from '@medusajs/ui';
import { momentText } from '@minomarkt/shared/format';
import { ProblemCode } from '@minomarkt/shared/problems';
import { SettingKeys, Settings } from '@minomarkt/shared/settings/groups';
import type { ProblemValues } from '@minomarkt/shared/shapes/problem';
import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { type QueryKey, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useMemo, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';
import { useLeaveQuestion } from '~/admin/components/access/use-leave-question';
import { changedValues } from '~/admin/components/catalogue/changed-values';
import {
    type FieldPlace,
    FieldPlaceContext,
} from '~/admin/components/field-place';
import { NotRead } from '~/admin/components/not-read';

import {
    addressOf,
    type LoadedSettings,
    readSettings,
    settingsKey,
} from './read-settings';
import {
    SettingsContext,
    type SettingsFormValues,
    textKeyOf,
} from './settings-context';

type Clash = ProblemValues<typeof ProblemCode.ChangedMeanwhile>;

const Saved = z.object({ isFollowedUp: z.boolean() });

function filledKeys(keys: SettingsFormValues['keys']): unknown {
    return Object.fromEntries(
        Object.entries(keys).filter(
            ([, value]) => typeof value !== 'string' || value.trim() !== '',
        ),
    );
}

function isKey(group: SettingGroup, field: string): boolean {
    const keys = SettingKeys[group];
    return keys instanceof z.ZodObject
        ? Object.hasOwn(keys.shape, field)
        : field.includes(':');
}

function schemaOf(
    group: SettingGroup,
): z.ZodType<SettingsFormValues, SettingsFormValues> {
    const keys = SettingKeys[group];
    return z.object({
        content: z.record(z.string(), z.unknown()).pipe(Settings[group]),
        keys: z.preprocess(
            filledKeys,
            keys instanceof z.ZodObject ? keys.partial() : keys,
        ),
    });
}

function fieldsOf(group: SettingGroup): FieldPlace {
    return {
        emptyText: '',
        nameOf: (name) => `content.${name}`,
        onlyWholeNumbers: false,
        textKeyOf: (name) => textKeyOf(group, name),
    };
}

export function Block({
    children,
    name,
}: {
    readonly children: ReactNode;
    readonly name: string;
}) {
    const { t } = useTranslation('settings');
    return (
        <Container className="flex flex-col gap-y-6">
            <Heading level="h2">{t(`blocks.${name}`)}</Heading>
            {children}
        </Container>
    );
}

interface LoadedFormProps {
    readonly children: ReactNode;
    readonly group: SettingGroup;
    readonly loaded: LoadedSettings;
    readonly onSaved: () => Promise<unknown>;
}

function LoadedForm({ children, group, loaded, onSaved }: LoadedFormProps) {
    const [clash, setClash] = useState<Clash | null>(null);
    const { isRunning, run } = useConfirmedAction();
    const { t } = useTranslation('settings');
    const schema = useMemo(() => schemaOf(group), [group]);
    const form = useForm<SettingsFormValues>({
        defaultValues: { content: loaded.content, keys: {} },
        resolver: zodResolver(schema),
    });
    const letGo = useLeaveQuestion(form.formState.isDirty);
    const place = useMemo(
        () => ({ facts: loaded.facts, group, keyStates: loaded.keys }),
        [group, loaded.facts, loaded.keys],
    );
    const fields = useMemo(() => fieldsOf(group), [group]);

    async function save(
        { content, keys }: SettingsFormValues,
        version: string | null,
    ): Promise<void> {
        const body = {
            content: changedValues(loaded.content, content),
            keys,
            version,
        };
        if (
            Object.keys(body.content).length === 0 &&
            Object.keys(keys).length === 0
        ) {
            toast.info(t('form.nothing'));
            return;
        }
        const saved = await run({
            address: addressOf(group),
            body,
            confirmText: t('form.saveAnyway'),
            title: t('form.sure'),
        });
        if (saved.isDone) {
            letGo();
            setClash(null);
            if (Saved.parse(saved.answer).isFollowedUp) {
                toast.success(t('form.saved'));
            } else {
                toast.warning(t('form.savedInPart'));
            }
            await onSaved();
            return;
        }
        if ('isCancelled' in saved || saved.problem === null) {
            return;
        }
        if (saved.problem.code === ProblemCode.ChangedMeanwhile) {
            setClash(saved.problem.values);
        }
        if (saved.problem.code === ProblemCode.DetailsMissing) {
            for (const { fault, field } of saved.problem.values.fields) {
                form.setError(
                    isKey(group, field) ? `keys.${field}` : `content.${field}`,
                    { type: fault },
                );
            }
        }
    }

    async function saveOverNewest(values: SettingsFormValues): Promise<void> {
        try {
            const newest = await readSettings(group);
            await save(values, newest.version);
        } catch {
            toast.warning(t('form.failed'));
        }
    }

    return (
        <SettingsContext value={place}>
            <FormProvider {...form}>
                <form
                    autoComplete="off"
                    className="flex flex-col gap-y-3"
                    noValidate
                    onSubmit={(event) => {
                        void form.handleSubmit(
                            (values) =>
                                clash === null
                                    ? save(values, loaded.version)
                                    : saveOverNewest(values),
                            () => {
                                toast.warning(t('form.check'));
                            },
                        )(event);
                    }}
                >
                    {clash !== null && (
                        <Alert variant="warning">
                            <Text>
                                {t('form.clash', {
                                    person: clash.person ?? t('form.somebody'),
                                    time:
                                        clash.at === null
                                            ? ''
                                            : `(${momentText(clash.at)})`,
                                })}
                            </Text>
                            <Button
                                onClick={() => void onSaved()}
                                size="small"
                                type="button"
                                variant="secondary"
                            >
                                {t('form.loadNewest')}
                            </Button>
                        </Alert>
                    )}
                    <FieldPlaceContext value={fields}>
                        {children}
                    </FieldPlaceContext>
                    <div className="flex justify-end">
                        <Button isLoading={isRunning} type="submit">
                            {t(
                                clash === null
                                    ? 'form.save'
                                    : 'form.saveAnyway',
                            )}
                        </Button>
                    </div>
                </form>
            </FormProvider>
        </SettingsContext>
    );
}

interface SettingsFormProps extends Pick<
    LoadedFormProps,
    'children' | 'group'
> {
    readonly alsoReads?: readonly QueryKey[];
}

export function SettingsForm({
    alsoReads = [],
    children,
    group,
}: SettingsFormProps) {
    const client = useQueryClient();
    const query = useQuery({
        gcTime: 0,
        queryFn: () => readSettings(group),
        queryKey: settingsKey(group),
        refetchOnReconnect: false,
        refetchOnWindowFocus: false,
        staleTime: Infinity,
    });
    const { data, dataUpdatedAt, refetch } = query;
    if (data === undefined) {
        return (
            <Container>
                <NotRead query={query} />
            </Container>
        );
    }

    async function readAgain(): Promise<void> {
        await refetch();
        await Promise.all(
            alsoReads.map((queryKey) => client.invalidateQueries({ queryKey })),
        );
    }

    return (
        <LoadedForm
            group={group}
            key={dataUpdatedAt}
            loaded={data}
            onSaved={readAgain}
        >
            {children}
        </LoadedForm>
    );
}
