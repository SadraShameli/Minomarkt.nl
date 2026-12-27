import type { MessageChoices } from '@minomarkt/shared/shapes/account';
import { Fragment } from 'react';

import {
    Field,
    FieldContent,
    FieldDescription,
    FieldLabel,
} from '~/components/ui/field';
import { Switch } from '~/components/ui/switch';

import { AccountPart, PartTitle } from '~/features/account/account-part';
import { NativeCheckbox } from '~/features/account/frame/native-checkbox';

const SWITCHES = [
    {
        name: 'newsletter',
        text: 'Acties, nieuwe gerechten en seizoensaanbiedingen.',
        title: 'Nieuwsbrief',
    },
    {
        name: 'reminder',
        text: 'Een korte herinnering op de dag dat je je bestelling ophaalt.',
        title: 'Afhaalherinnering',
    },
    {
        name: 'reviewRequest',
        text: 'Na het ophalen vragen we hoe je bestelling smaakte.',
        title: 'Beoordelingsverzoeken',
    },
] as const satisfies readonly {
    readonly name: keyof MessageChoices;
    readonly text: string;
    readonly title: string;
}[];

interface MessagesProps {
    readonly choices: MessageChoices;
    readonly isNewsletterOn: boolean;
    readonly onChoose: (choice: Partial<MessageChoices>) => void;
}

export function Messages({ choices, isNewsletterOn, onChoose }: MessagesProps) {
    return (
        <AccountPart>
            <PartTitle>Communicatie</PartTitle>
            <div className="grid gap-space-24">
                {SWITCHES.filter(
                    ({ name }) => name !== 'newsletter' || isNewsletterOn,
                ).map(({ name, text, title }) => (
                    <Fragment key={name}>
                        <NativeCheckbox isChecked={choices[name]} name={name}>
                            <span className="block text-22 leading-[1.2] font-extrabold">
                                {title}
                            </span>
                            <span className="text-[16px] font-medium desktop:text-[18px]">
                                {text}
                            </span>
                        </NativeCheckbox>
                        <Field
                            className="relative items-center gap-space-24 noscript:hidden"
                            orientation="horizontal"
                        >
                            <FieldContent>
                                <FieldLabel className="cursor-pointer text-22 group-data-[orientation=horizontal]/field:leading-[1.2] group-data-[orientation=horizontal]/field:font-extrabold after:absolute after:inset-0">
                                    {title}
                                </FieldLabel>
                                <FieldDescription className="mt-0 text-[16px] desktop:text-[18px] desktop:leading-[1.45]">
                                    {text}
                                </FieldDescription>
                            </FieldContent>
                            <Switch
                                checked={choices[name]}
                                onCheckedChange={(isOn) =>
                                    onChoose({ [name]: isOn })
                                }
                            />
                        </Field>
                    </Fragment>
                ))}
            </div>
        </AccountPart>
    );
}
