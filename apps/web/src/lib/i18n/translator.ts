import type {
    createTranslator,
    NamespaceKeys,
    NestedKeyOf,
} from 'use-intl/core';

import type { Messages } from './messages';

export type MessageNamespace = NamespaceKeys<Messages, NestedKeyOf<Messages>>;

export type Translator<Namespace extends MessageNamespace> = ReturnType<
    typeof createTranslator<Messages, Namespace>
>;
