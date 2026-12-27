import {
    type Condition,
    type Field,
    type Payload,
    type PayloadRequest,
    type SanitizedConfig,
    type TabAsField,
    traverseFields,
} from 'payload';
import * as z from 'zod';

import { blocks } from '~/content/lists/blocks';

const MEDIA = 'media';

const RichTextBlock = z.object({
    fields: z.looseObject({ blockType: z.string() }),
    type: z.literal('block'),
});

type Visit = (field: Field | TabAsField, value: unknown) => void;

interface Walk {
    readonly config: SanitizedConfig;
    readonly onlyShownTo?: {
        readonly data: object;
        readonly user: PayloadRequest['user'];
    };
}

interface ContentPlace {
    readonly data: object;
    readonly fields: Field[];
    readonly link: string;
    readonly name: string;
}

export function valueOf(ref: unknown, name: string): unknown {
    return typeof ref === 'object' && ref !== null && Object.hasOwn(ref, name)
        ? (ref as Record<string, unknown>)[name]
        : undefined;
}

export function nodesIn(node: unknown): unknown[] {
    const children = valueOf(node, 'children');
    return [
        node,
        ...(Array.isArray(children) ? children.flatMap(nodesIn) : []),
    ];
}

function conditionOf(field: Field | TabAsField): Condition | undefined {
    return 'admin' in field ? field.admin?.condition : undefined;
}

export function walkFields(
    fields: Field[],
    ref: object,
    walk: Walk,
    visit: Visit,
): void {
    const { config, onlyShownTo } = walk;
    let block = ref;
    traverseFields({
        callback: ({ field, next, parentPath, ref: siblings }) => {
            if (siblings === ref || valueOf(siblings, 'blockType')) {
                block = siblings as object;
            }
            const isHidden =
                onlyShownTo !== undefined &&
                conditionOf(field)?.(onlyShownTo.data, siblings ?? {}, {
                    blockData: block,
                    operation: 'update',
                    path: parentPath.split('.').filter(Boolean),
                    user: onlyShownTo.user,
                }) === false;
            if (isHidden) {
                next?.();
                return;
            }
            if (!('name' in field) || field.name === undefined) {
                return;
            }
            const value = valueOf(siblings, field.name);
            visit(field, value);
            if (field.type !== 'richText') {
                return;
            }
            for (const node of nodesIn(valueOf(value, 'root'))) {
                const inText = RichTextBlock.safeParse(node);
                const known = blocks.find(
                    ({ slug }) => slug === inText.data?.fields.blockType,
                );
                if (inText.success && known !== undefined) {
                    walkFields(known.fields, inText.data.fields, walk, visit);
                }
            }
        },
        config,
        fields,
        fillEmpty: false,
        ref,
    });
}

export async function readAllContent(
    payload: Payload,
    draft: boolean,
    req?: PayloadRequest,
): Promise<ContentPlace[]> {
    const { collections, globals, routes } = payload.config;
    const places: ContentPlace[] = [];
    for (const { admin, fields, slug } of collections) {
        if (
            admin.hidden === true ||
            slug === MEDIA ||
            slug.startsWith('payload-')
        ) {
            continue;
        }
        const { docs } = await payload.find({
            collection: slug,
            depth: 0,
            draft,
            pagination: false,
            ...(req && { req }),
        });
        for (const data of docs) {
            const name = valueOf(data, admin.useAsTitle ?? 'id');
            places.push({
                data,
                fields,
                link: `${routes.admin}/collections/${slug}/${data.id}`,
                name:
                    typeof name === 'string' && name !== ''
                        ? name
                        : `${slug} ${data.id}`,
            });
        }
    }
    for (const { fields, label, slug } of globals) {
        places.push({
            data: await payload.findGlobal({
                depth: 0,
                draft,
                ...(req && { req }),
                slug,
            }),
            fields,
            link: `${routes.admin}/globals/${slug}`,
            name: typeof label === 'string' ? label : slug,
        });
    }
    return places;
}
