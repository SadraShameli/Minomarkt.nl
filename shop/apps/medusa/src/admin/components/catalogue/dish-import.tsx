import {
    Badge,
    Button,
    FocusModal,
    Input,
    Label,
    Text,
    toast,
} from '@medusajs/ui';
import { type ChangeEvent, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import type { ImportedDishes } from '../../../workflows/catalogue/import-dishes.ts';
import type {
    ImportLook,
    LookedRow,
} from '../../../workflows/catalogue/look-at-import.ts';
import { useCatalogueSave, type WrongField } from './catalogue-client.ts';

const IMPORT = '/admin/shop/dishes/import';
const ROWS_AT_ONCE = 50;
const OLD_EXCEL = 'windows-1252';

const ORDER = ['wrong', 'new', 'changed', 'unchanged'] as const;

const WHOLE_FILE = ['file', 'rows'];

const count = z.number().int();

const Look: z.ZodType<ImportLook> = z.object({
    key: z.string().nullable(),
    rows: z.array(
        z.object({
            changes: z.array(
                z.object({
                    column: z.string(),
                    from: z.string(),
                    to: z.string(),
                }),
            ),
            dishId: z.string().nullable(),
            faults: z.array(
                z.object({
                    column: z.string().nullable(),
                    fault: z.enum([
                        'invalid',
                        'missing_cells',
                        'required',
                        'too_long',
                        'twice_in_file',
                        'unknown_name',
                    ]),
                    value: z.string().nullable(),
                }),
            ),
            name: z.string(),
            notes: z.array(z.string()),
            number: count,
            result: z.enum(ORDER),
        }),
    ),
});

const Imported: z.ZodType<ImportedDishes> = z.object({
    changed: count,
    made: count,
});

interface ReadFile {
    readonly look: ImportLook;
    readonly text: string;
}

export function decodeSheet(bytes: ArrayBuffer): string {
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
        return new TextDecoder(OLD_EXCEL).decode(bytes);
    }
}

function RowDetails({ row }: { readonly row: LookedRow }) {
    const { t } = useTranslation('catalogue');
    const shown = (cell: string): string => cell || t('import.empty');
    return (
        <ul className="flex flex-col gap-y-1">
            {row.faults.map(({ column, fault, value }) => (
                <Text asChild key={`${column}-${fault}`} size="small">
                    <li>
                        {[column, t(`import.faults.${fault}`, { value })]
                            .filter((part) => part !== null)
                            .join(': ')}
                    </li>
                </Text>
            ))}
            {row.changes.map(({ column, from, to }) => (
                <Text
                    asChild
                    className="[overflow-wrap:anywhere]"
                    key={column}
                    size="small"
                >
                    <li>
                        {row.dishId === null
                            ? `${column}: ${shown(to)}`
                            : t('import.change', {
                                  column,
                                  from: shown(from),
                                  to: shown(to),
                              })}
                    </li>
                </Text>
            ))}
            {row.notes.map((note) => (
                <Text asChild key={note} size="small" weight="plus">
                    <li>{note}</li>
                </Text>
            ))}
        </ul>
    );
}

function LookedRows({ rows }: Pick<ImportLook, 'rows'>) {
    const [most, setMost] = useState(ROWS_AT_ONCE);
    const { t } = useTranslation('catalogue');
    const sorted = ORDER.filter((result) => result !== 'unchanged').flatMap(
        (result) => rows.filter((row) => row.result === result),
    );
    return (
        <>
            <ul className="flex flex-col divide-y">
                {sorted.slice(0, most).map((row) => (
                    <li className="flex flex-col gap-y-2 py-3" key={row.number}>
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge
                                color={
                                    row.result === 'wrong' ? 'orange' : 'grey'
                                }
                                size="2xsmall"
                            >
                                {t(`import.results.${row.result}`)}
                            </Badge>
                            <Text size="small" weight="plus">
                                {t('import.row', {
                                    name: row.name,
                                    number: row.number,
                                })}
                            </Text>
                        </div>
                        <RowDetails row={row} />
                    </li>
                ))}
            </ul>
            {sorted.length > most && (
                <div>
                    <Button
                        onClick={() => setMost(most + ROWS_AT_ONCE)}
                        size="small"
                        type="button"
                        variant="secondary"
                    >
                        {t('import.more')}
                    </Button>
                </div>
            )}
        </>
    );
}

function FileFaults({ wrong }: { readonly wrong: readonly WrongField[] }) {
    const { t } = useTranslation('catalogue');
    const names = wrong.map(({ name }) => name);
    const whole = names.filter((name) => WHOLE_FILE.includes(name));
    const columns = names.filter((name) => !WHOLE_FILE.includes(name));
    return (
        <div role="alert">
            {whole.map((name) => (
                <Text key={name} size="small" weight="plus">
                    {t(`import.wrong.${name}`)}
                </Text>
            ))}
            {columns.length > 0 && (
                <Text size="small" weight="plus">
                    {t('import.wrong.columns', { names: columns.join(', ') })}
                </Text>
            )}
        </div>
    );
}

function ImportSteps({ onDone }: { readonly onDone: () => void }) {
    const id = useId();
    const [read, setRead] = useState<ReadFile | null>(null);
    const [wrong, setWrong] = useState<readonly WrongField[]>([]);
    const { t } = useTranslation('catalogue');
    const { isSaving, save } = useCatalogueSave();

    async function lookAt({
        target,
    }: ChangeEvent<HTMLInputElement>): Promise<void> {
        const [file] = target.files ?? [];
        setRead(null);
        setWrong([]);
        if (!file) {
            return;
        }
        const text = decodeSheet(await file.arrayBuffer());
        target.value = '';
        const looked = await save({
            address: `${IMPORT}/look`,
            body: { file: text },
            title: t('import.title'),
        });
        if (looked.isSaved) {
            setRead({ look: Look.parse(looked.answer), text });
        } else {
            setWrong(looked.wrong);
        }
    }

    async function carryOut({ look, text }: ReadFile): Promise<void> {
        const outcome = await save({
            address: IMPORT,
            body: { file: text, key: look.key },
            title: t('import.title'),
        });
        if (outcome.isSaved) {
            toast.success(
                t('import.done', { ...Imported.parse(outcome.answer) }),
            );
            onDone();
        }
    }

    const amountOf = (result: LookedRow['result']): number =>
        read?.look.rows.filter((row) => row.result === result).length ?? 0;
    return (
        <div className="flex w-full max-w-2xl flex-col gap-y-6">
            <div className="flex flex-col gap-y-2">
                <Label htmlFor={id} size="small" weight="plus">
                    {t('import.file')}
                </Label>
                <Input
                    accept=".csv,text/csv"
                    aria-describedby={`${id}-hint`}
                    disabled={isSaving}
                    id={id}
                    onChange={(event) => void lookAt(event)}
                    type="file"
                />
                <Text
                    className="text-ui-fg-subtle"
                    id={`${id}-hint`}
                    size="small"
                >
                    {t('import.hint')}
                </Text>
            </div>
            {wrong.length > 0 && <FileFaults wrong={wrong} />}
            {isSaving && (
                <Text role="status" size="small">
                    {t('import.wait')}
                </Text>
            )}
            {read !== null && (
                <>
                    <Text role="status" size="small" weight="plus">
                        {ORDER.map((result) =>
                            t(`import.amounts.${result}`, {
                                amount: amountOf(result),
                            }),
                        ).join(' ')}
                    </Text>
                    <LookedRows rows={read.look.rows} />
                    {read.look.key === null ? (
                        <Text size="small" weight="plus">
                            {t(
                                amountOf('wrong') > 0
                                    ? 'import.repairFirst'
                                    : 'import.nothing',
                            )}
                        </Text>
                    ) : (
                        <div className="bg-ui-bg-base sticky -bottom-10 py-3">
                            <Button
                                isLoading={isSaving}
                                onClick={() => void carryOut(read)}
                                type="button"
                            >
                                {t('import.agree', {
                                    count:
                                        amountOf('new') + amountOf('changed'),
                                })}
                            </Button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

export function DishImport() {
    const [isOpen, setIsOpen] = useState(false);
    const { t } = useTranslation('catalogue');
    return (
        <FocusModal onOpenChange={setIsOpen} open={isOpen}>
            <FocusModal.Trigger asChild>
                <Button size="small" type="button" variant="secondary">
                    {t('import.title')}
                </Button>
            </FocusModal.Trigger>
            <FocusModal.Content aria-describedby={undefined}>
                <FocusModal.Header>
                    <FocusModal.Title>{t('import.title')}</FocusModal.Title>
                </FocusModal.Header>
                <FocusModal.Body className="flex justify-center overflow-y-auto px-6 py-10">
                    <ImportSteps onDone={() => setIsOpen(false)} />
                </FocusModal.Body>
            </FocusModal.Content>
        </FocusModal>
    );
}
