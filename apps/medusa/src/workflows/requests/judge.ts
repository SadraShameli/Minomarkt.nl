import type { RequestInput } from '@minomarkt/shared/shapes/requests';
import type { Locale } from '@minomarkt/shared/values/locale';
import { RequestBox } from '@minomarkt/shared/values/requests';

export interface Verdict {
    readonly box: Exclude<RequestBox, typeof RequestBox.Trash>;
}

export interface JudgedRequest {
    readonly input: RequestInput;
    readonly language: Locale;
}

export function judgeRequest({
    input,
}: Pick<JudgedRequest, 'input'>): Verdict {
    if (input.trap.trim() !== '') {
        return { box: RequestBox.Spam };
    }
    return { box: input.isProven ? RequestBox.Active : RequestBox.Doubtful };
}
