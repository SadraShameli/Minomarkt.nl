import type { FieldDescriptionServerProps } from 'payload';

import { FieldDescription } from '@payloadcms/ui';

import type { EditedPage } from '~/content/page-field-rules';

import { readEditedPage } from '~/content/page-fields';

type Props = FieldDescriptionServerProps & {
    readonly notes: Partial<Record<EditedPage, string>>;
    readonly path: string;
};

export function PageNote({ data, field, notes, path }: Props) {
    const page = readEditedPage(data);
    const note = page === null ? undefined : notes[page];
    const usual =
        field.admin && 'description' in field.admin
            ? field.admin.description
            : undefined;
    const description =
        note ?? (typeof usual === 'string' ? usual : undefined);

    return description === undefined ? null : (
        <FieldDescription description={description} path={path} />
    );
}
