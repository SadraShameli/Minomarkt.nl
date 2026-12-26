'use client';

import { type ReactNode, useState } from 'react';

import { Icon, IconName } from '~/components/icons';
import { Button } from '~/components/ui/button';
import { Calendar } from '~/components/ui/calendar';
import { Checkbox } from '~/components/ui/checkbox';
import {
    Combobox,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxInput,
    ComboboxItem,
    ComboboxList,
} from '~/components/ui/combobox';
import {
    Field,
    FieldActions,
    FieldChoice,
    FieldContent,
    FieldDescription,
    FieldError,
    FieldGroup,
    FieldLabel,
    FieldLegend,
    FieldSeparator,
    FieldSet,
    FieldTitle,
} from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
} from '~/components/ui/input-group';
import {
    InputOTP,
    InputOTPGroup,
    InputOTPSeparator,
    InputOTPSlot,
} from '~/components/ui/input-otp';
import {
    NativeSelect,
    NativeSelectOption,
} from '~/components/ui/native-select';
import { RadioGroup, RadioGroupItem } from '~/components/ui/radio-group';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '~/components/ui/select';
import { Slider } from '~/components/ui/slider';
import { Switch } from '~/components/ui/switch';
import { Textarea } from '~/components/ui/textarea';

const SUBJECTS = [
    { label: 'Bestelling', value: 'order' },
    { label: 'Catering', value: 'catering' },
    { label: 'Iets anders', value: 'other' },
];
const DISHES = ['Dürüm kipdöner', 'Kapsalon', 'Lahmacun', 'Pizza Margherita'];
const FIRST_DAY = new Date(2027, 0, 9);
const CARD =
    'flex flex-col gap-space-28 rounded-corner-36 bg-white p-space-36 max-desktop:px-space-18';

function PasswordField() {
    const [isShown, setIsShown] = useState(false);

    return (
        <Field>
            <FieldLabel>Wachtwoord</FieldLabel>
            <InputGroup>
                <InputGroupInput
                    autoComplete="off"
                    defaultValue="voorbeeld"
                    type={isShown ? 'text' : 'password'}
                />
                <InputGroupAddon align="inline-end">
                    <InputGroupButton onClick={() => setIsShown(!isShown)}>
                        {isShown ? 'Verberg' : 'Toon'}
                        <span className="sr-only">wachtwoord</span>
                    </InputGroupButton>
                </InputGroupAddon>
            </InputGroup>
        </Field>
    );
}

function Choices({ children }: { children: ReactNode }) {
    return <div className="flex flex-col gap-space-20">{children}</div>;
}

export function FieldsExample() {
    const [day, setDay] = useState<Date | undefined>(FIRST_DAY);

    return (
        <div className="flex flex-col gap-space-24 rounded-panel bg-primary-100 p-space-24 max-desktop:p-2.5">
            <form className={CARD} onSubmit={(event) => event.preventDefault()}>
                <FieldGroup>
                    <Field width="paired">
                        <FieldLabel>Naam</FieldLabel>
                        <Input placeholder="Je naam" />
                    </Field>
                    <Field width="paired">
                        <FieldLabel>Datum</FieldLabel>
                        <InputGroup>
                            <InputGroupInput defaultValue="09-01-2027" />
                            <InputGroupAddon align="inline-end">
                                <Icon name={IconName.Calendar} />
                            </InputGroupAddon>
                        </InputGroup>
                    </Field>
                    <Field invalid>
                        <FieldLabel>E-mailadres</FieldLabel>
                        <Input defaultValue="naam@" type="email" />
                        <FieldDescription>
                            Hier sturen we je bevestiging heen.
                        </FieldDescription>
                        <FieldError>
                            Vul een geldig e-mailadres in.
                        </FieldError>
                    </Field>
                    <Field disabled>
                        <FieldLabel>Klantnummer</FieldLabel>
                        <Input defaultValue="1234" />
                    </Field>
                    <PasswordField />
                    <Field>
                        <FieldLabel>Onderwerp</FieldLabel>
                        <NativeSelect defaultValue="">
                            <NativeSelectOption value="">
                                Maak een keuze
                            </NativeSelectOption>
                            {SUBJECTS.map(({ label, value }) => (
                                <NativeSelectOption key={value} value={value}>
                                    {label}
                                </NativeSelectOption>
                            ))}
                        </NativeSelect>
                    </Field>
                    <Field>
                        <FieldLabel>Soort vraag</FieldLabel>
                        <Select defaultValue="catering" items={SUBJECTS}>
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {SUBJECTS.map(({ label, value }) => (
                                    <SelectItem key={value} value={value}>
                                        {label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </Field>
                    <Field>
                        <FieldLabel>Gerecht</FieldLabel>
                        <Combobox items={DISHES}>
                            <ComboboxInput placeholder="Zoek een gerecht" />
                            <ComboboxContent>
                                <ComboboxEmpty>
                                    Geen gerecht gevonden.
                                </ComboboxEmpty>
                                <ComboboxList>
                                    {(dish: string) => (
                                        <ComboboxItem key={dish} value={dish}>
                                            {dish}
                                        </ComboboxItem>
                                    )}
                                </ComboboxList>
                            </ComboboxContent>
                        </Combobox>
                    </Field>
                    <Field invalid width="wide">
                        <FieldLabel>Bericht</FieldLabel>
                        <Textarea placeholder="Typ hier je vraag" />
                        <FieldError
                            errors={[{ message: 'Vul je bericht in.' }]}
                        />
                    </Field>
                    <FieldSeparator>of</FieldSeparator>
                    <FieldActions>
                        <Button size="sm" variant="secondary">
                            Annuleren
                        </Button>
                        <Button size="sm">Versturen</Button>
                    </FieldActions>
                </FieldGroup>
            </form>
            <div className={CARD}>
                <Choices>
                    <Field orientation="horizontal">
                        <Checkbox defaultChecked />
                        <FieldLabel>Ik wil de nieuwsbrief ontvangen</FieldLabel>
                    </Field>
                    <Field invalid orientation="horizontal">
                        <Checkbox />
                        <FieldContent>
                            <FieldLabel>Ik ga akkoord met de regels</FieldLabel>
                            <FieldError>Vink dit aan om te bestellen.</FieldError>
                        </FieldContent>
                    </Field>
                    <Field disabled orientation="horizontal">
                        <Checkbox />
                        <FieldLabel>Punten inwisselen</FieldLabel>
                    </Field>
                </Choices>
                <FieldSet>
                    <FieldLegend>Hoe wil je betalen?</FieldLegend>
                    <RadioGroup aria-label="Betaling" defaultValue="ideal">
                        <FieldChoice>
                            <RadioGroupItem value="ideal" />
                            <FieldTitle>iDEAL</FieldTitle>
                        </FieldChoice>
                        <FieldChoice>
                            <RadioGroupItem value="pickup" />
                            <FieldTitle>Betalen bij afhalen</FieldTitle>
                        </FieldChoice>
                    </RadioGroup>
                </FieldSet>
                <Choices>
                    <Field orientation="horizontal">
                        <FieldLabel>Mail over mijn punten</FieldLabel>
                        <Switch className="ml-auto" defaultChecked />
                    </Field>
                    <Field orientation="horizontal">
                        <FieldLabel>Sms over mijn bestelling</FieldLabel>
                        <Switch className="ml-auto" />
                    </Field>
                    <Field orientation="horizontal">
                        <FieldLabel>Statistieken</FieldLabel>
                        <Switch className="ml-auto" variant="outline" />
                    </Field>
                    <Field orientation="horizontal">
                        <FieldLabel>Marketing</FieldLabel>
                        <Switch
                            className="ml-auto"
                            defaultChecked
                            variant="outline"
                        />
                    </Field>
                </Choices>
                <Slider
                    aria-label="Aantal personen"
                    defaultValue={[40]}
                    max={200}
                    min={10}
                />
                <InputOTP aria-label="Code uit de sms" maxLength={6}>
                    <InputOTPGroup>
                        <InputOTPSlot index={0} />
                        <InputOTPSlot index={1} />
                        <InputOTPSlot index={2} />
                    </InputOTPGroup>
                    <InputOTPSeparator />
                    <InputOTPGroup>
                        <InputOTPSlot index={3} />
                        <InputOTPSlot index={4} />
                        <InputOTPSlot index={5} />
                    </InputOTPGroup>
                </InputOTP>
                <Calendar
                    className="max-w-full rounded-corner-28 shadow-popover"
                    disabled={{ before: FIRST_DAY }}
                    mode="single"
                    month={FIRST_DAY}
                    onSelect={setDay}
                    selected={day}
                    startMonth={FIRST_DAY}
                    today={new Date(2027, 0, 12)}
                />
            </div>
        </div>
    );
}
