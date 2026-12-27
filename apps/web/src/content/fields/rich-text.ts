import {
    BlockquoteFeature,
    BlocksFeature,
    BoldFeature,
    EXPERIMENTAL_TableFeature,
    FixedToolbarFeature,
    HeadingFeature,
    HorizontalRuleFeature,
    InlineToolbarFeature,
    ItalicFeature,
    lexicalEditor,
    LinkFeature,
    OrderedListFeature,
    ParagraphFeature,
    StrikethroughFeature,
    UnderlineFeature,
    UnorderedListFeature,
    UploadFeature,
} from '@payloadcms/richtext-lexical';
import type { Block, RichTextField } from 'payload';

import { wordsInText } from '~/content/utilities/words-in-text';

import { ownAddress } from './link';
import { adminOf, type FieldSettings } from './settings';

interface RichTextSettings extends FieldSettings {
    readonly blocks?: Block[];
}

export function richText({
    blocks = [],
    condition,
    description,
    label,
    name,
    required = false,
}: RichTextSettings): RichTextField {
    return {
        admin: adminOf({ condition, description }),
        editor: lexicalEditor({
            features: [
                ParagraphFeature(),
                HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4'] }),
                BoldFeature(),
                ItalicFeature(),
                UnderlineFeature(),
                StrikethroughFeature(),
                UnorderedListFeature(),
                OrderedListFeature(),
                BlockquoteFeature(),
                HorizontalRuleFeature(),
                EXPERIMENTAL_TableFeature(),
                LinkFeature({
                    enabledCollections: ['pages', 'articles', 'media'],
                    fields: ({ defaultFields }) =>
                        defaultFields.map((field) =>
                            field.name === 'url'
                                ? ownAddress(
                                      (_, siblingData) =>
                                          siblingData.linkType !== 'internal',
                                  )
                                : field,
                        ),
                }),
                UploadFeature({ enabledCollections: ['media'] }),
                BlocksFeature({ blocks, inlineBlocks: wordsInText }),
                FixedToolbarFeature(),
                InlineToolbarFeature(),
            ],
        }),
        label,
        localized: true,
        name,
        required,
        type: 'richText',
    };
}
