import { onDemand } from '~/lib/on-demand';

export type IsPhone = (phone: string) => boolean;

export const phoneCheck = onDemand(() => import('@minomarkt/shared/phone'));

export const isPhoneSoFar: IsPhone = (phone) =>
    phoneCheck.read()?.isPhone(phone) ?? true;

export async function loadPhoneCheck(): Promise<void> {
    try {
        await phoneCheck.load();
    } catch (error) {
        reportError(error);
    }
}

export function afterPhoneCheck<Input extends unknown[], Answer>(
    check: (...input: Input) => Answer | Promise<Answer>,
): (...input: Input) => Promise<Answer> {
    return async (...input) => {
        await loadPhoneCheck();
        return check(...input);
    };
}
