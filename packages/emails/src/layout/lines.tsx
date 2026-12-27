import { isolated } from '@minomarkt/shared/isolated';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import { Fragment } from 'react';

export function Lines({ text }: { text: string }) {
    return text.split('\n').map((line, position) => (
        <Fragment key={position}>
            {position > 0 && <br />}
            {line}
        </Fragment>
    ));
}

export function LeftToRight({
    locale = DEFAULT_LOCALE,
    text,
}: {
    locale?: Locale | undefined;
    text: string;
}) {
    const lines = text.split('\n').map((line) => isolated(line, locale));

    return (
        <span dir="ltr">
            <Lines text={lines.join('\n')} />
        </span>
    );
}
