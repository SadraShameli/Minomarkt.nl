import type { MessageChoices } from '@minomarkt/shared/shapes/account';
import { useTranslations } from 'next-intl';

import {
    Field,
    FieldContent,
    FieldDescription,
    FieldLabel,
} from '~/components/ui/field';
import { Switch } from '~/components/ui/switch';
import { AccountPart, PartTitle } from '~/features/account/account-part';

const SWITCHES = [
    'newsletter',
    'reminder',
    'reviewRequest',
] as const satisfies readonly (keyof MessageChoices)[];

interface MessagesProps {
    readonly choices: MessageChoices;
    readonly isNewsletterOn: boolean;
    readonly onChoose: (name: keyof MessageChoices, isOn: boolean) => void;
}

export function Messages({ choices, isNewsletterOn, onChoose }: MessagesProps) {
    const t = useTranslations('account.preferences.messages');

    return (
        <AccountPart>
            <PartTitle>{t('title')}</PartTitle>
            <div className="grid gap-space-20-24">
                {SWITCHES.filter(
                    (name) => name !== 'newsletter' || isNewsletterOn,
                ).map((name) => (
                    <Field
                        className="relative items-center gap-space-20-24"
                        key={name}
                        orientation="horizontal"
                    >
                        <FieldContent>
                            <FieldLabel className="cursor-pointer text-20-22 group-data-[orientation=horizontal]/field:leading-[1.2] group-data-[orientation=horizontal]/field:font-extrabold after:absolute after:inset-0">
                                {t(`${name}.title`)}
                            </FieldLabel>
                            <FieldDescription className="mt-0 text-[16px] desktop:text-[18px] desktop:leading-[1.45]">
                                {t(`${name}.text`)}
                            </FieldDescription>
                        </FieldContent>
                        <Switch
                            aria-label={t(`${name}.title`)}
                            checked={choices[name]}
                            onCheckedChange={(isOn) => onChoose(name, isOn)}
                        />
                    </Field>
                ))}
            </div>
        </AccountPart>
    );
}
