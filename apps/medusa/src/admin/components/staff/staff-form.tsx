import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Input, Select, Switch } from '@medusajs/ui';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Role } from '@minomarkt/shared/values/people';
import { useQueryClient } from '@tanstack/react-query';
import {
    type FieldPath,
    useController,
    type UseControllerReturn,
    useForm,
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';
import { useLeaveQuestion } from '~/admin/components/access/use-leave-question';
import {
    CALM_WHEN_WRONG,
    type ControlProps,
    FieldFrame,
} from '~/admin/components/settings/field-frame';
import { NewStaff, StaffWork } from '~/workflows/staff/staff-input';

import {
    STAFF_LIST,
    STAFF_LIST_KEY,
    StaffAnswer,
    type StaffMember,
} from './read-staff';

const BETWEEN_NUMBERS = /[\s,]+/;

const StaffEntry = z.object({
    ...NewStaff.shape,
    on: z.boolean(),
    telegramNumbers: z
        .string()
        .transform((text) =>
            text.split(BETWEEN_NUMBERS).filter((number) => number !== ''),
        )
        .pipe(NewStaff.shape.telegramNumbers.unwrap()),
});

type Entry = z.input<typeof StaffEntry>;
type Checked = z.output<typeof StaffEntry>;

interface StaffFormProps {
    readonly member: StaffMember | null;
    readonly onSaved: (answer: z.infer<typeof StaffAnswer>) => void;
}

function changesOf(
    { email, name, on, role, telegramNumbers }: Checked,
    member: StaffMember,
): Partial<Checked> {
    const isSameList =
        telegramNumbers.toSorted().join(',') ===
        member.telegramNumbers.toSorted().join(',');
    const isAsked = member.askedEmail !== null;
    return {
        ...((isAsked || email !== member.email) && { email }),
        ...(name !== member.name && { name }),
        ...(on !== member.on && { on }),
        ...(role !== member.role && { role }),
        ...(!isSameList && { telegramNumbers }),
    };
}

export function StaffForm({ member, onSaved }: StaffFormProps) {
    const { t } = useTranslation('settings');
    const client = useQueryClient();
    const { isRunning, run } = useConfirmedAction();
    const { control, formState, handleSubmit, setError } = useForm<
        Entry,
        unknown,
        Checked
    >({
        defaultValues: {
            email: member?.askedEmail ?? member?.email ?? '',
            name: member?.name ?? '',
            on: member?.on ?? true,
            role: member?.role ?? Role.Staff,
            telegramNumbers: member?.telegramNumbers.join(', ') ?? '',
        },
        resolver: zodResolver(StaffEntry),
    });
    const letGo = useLeaveQuestion(formState.isDirty);
    const email = useController({ control, name: 'email' });
    const name = useController({ control, name: 'name' });
    const on = useController({ control, name: 'on' });
    const role = useController({ control, name: 'role' });
    const numbers = useController({ control, name: 'telegramNumbers' });

    function frameOf<Name extends FieldPath<Entry>>({
        field,
        fieldState,
    }: UseControllerReturn<Entry, Name>) {
        return {
            isEmpty: field.value === '',
            isWrong: fieldState.invalid,
            textKey: `staff.fields.${field.name}`,
        };
    }

    async function save(entry: Checked): Promise<void> {
        const { on: _on, ...wanted } = entry;
        const saved = await run({
            address:
                member === null ? STAFF_LIST : `${STAFF_LIST}/${member.id}`,
            body:
                member === null
                    ? wanted
                    : {
                          ...changesOf(entry, member),
                          seen: member.savedState,
                          work: StaffWork.Save,
                      },
            title: t(member === null ? 'staff.add' : 'staff.change'),
        });
        if (saved.isDone) {
            letGo();
            onSaved(StaffAnswer.parse(saved.answer));
            return;
        }
        if ('isCancelled' in saved) {
            return;
        }
        if (saved.problem?.code === ProblemCode.ChangedMeanwhile) {
            await client.invalidateQueries({ queryKey: STAFF_LIST_KEY });
        }
        if (saved.problem?.code === ProblemCode.AddressInUse) {
            setError('email', { type: 'inUse' });
        }
        if (saved.problem?.code === ProblemCode.StillUsed) {
            setError('telegramNumbers', { type: 'inUse' });
        }
        if (saved.problem?.code === ProblemCode.DetailsMissing) {
            for (const { fault, field } of saved.problem.values.fields) {
                const place = StaffEntry.keyof().safeParse(
                    field.split('.', 1)[0],
                );
                if (place.success) {
                    setError(place.data, { type: fault });
                }
            }
        }
    }

    const textInput = (
        controlProps: ControlProps,
        { field }: typeof email | typeof name | typeof numbers,
        type = 'text',
    ) => (
        <Input
            {...controlProps}
            {...field}
            className={CALM_WHEN_WRONG}
            type={type}
        />
    );

    return (
        <form
            className="flex flex-col gap-y-6"
            noValidate
            onSubmit={(event) => void handleSubmit(save)(event)}
        >
            <FieldFrame {...frameOf(name)}>
                {(props) => textInput(props, name)}
            </FieldFrame>
            <FieldFrame {...frameOf(email)}>
                {(props) => textInput(props, email, 'email')}
            </FieldFrame>
            <FieldFrame {...frameOf(role)}>
                {(props) => (
                    <Select
                        onValueChange={role.field.onChange}
                        value={role.field.value}
                    >
                        <Select.Trigger {...props} ref={role.field.ref}>
                            <Select.Value />
                        </Select.Trigger>
                        <Select.Content>
                            {Object.values(Role).map((one) => (
                                <Select.Item key={one} value={one}>
                                    {t(`staff.roles.${one}`)}
                                </Select.Item>
                            ))}
                        </Select.Content>
                    </Select>
                )}
            </FieldFrame>
            <FieldFrame {...frameOf(numbers)}>
                {(props) => textInput(props, numbers)}
            </FieldFrame>
            {member !== null && (
                <FieldFrame {...frameOf(on)} isBeside>
                    {(props) => (
                        <Switch
                            {...props}
                            checked={on.field.value}
                            onCheckedChange={on.field.onChange}
                            ref={on.field.ref}
                        />
                    )}
                </FieldFrame>
            )}
            <Button className="self-end" isLoading={isRunning} type="submit">
                {t(member === null ? 'staff.add' : 'staff.save')}
            </Button>
        </form>
    );
}
