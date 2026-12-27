import type { Block, Condition } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { button } from '~/content/fields/button';
import { photo } from '~/content/fields/photo';
import { richText } from '~/content/fields/rich-text';
import { forPages } from '~/content/page-fields';

const isTyped: Condition = (_, { useQuestions }) => useQuestions === false;
const isFromList: Condition = (_, { useQuestions }) => useQuestions !== false;
const isWholeGroup: Condition = (_, { chooseQuestions, useQuestions }) =>
    useQuestions !== false && chooseQuestions !== true;
const isChosen: Condition = (_, { chooseQuestions, useQuestions }) =>
    useQuestions !== false && chooseQuestions === true;

export const accordion: Block = {
    slug: 'accordion',
    fields: forPages('accordion', [
        {
            admin: {
                description: 'De kop boven de vragen. Leeg: er staat geen kop.',
            },
            label: 'Titel',
            name: 'title',
            type: 'text',
        },
        {
            admin: {
                description: 'Staat onder de kop. Leeg: er staat geen tekst.',
            },
            label: 'Tekst',
            name: 'text',
            type: 'textarea',
        },
        photo({
            description:
                'Staat naast de vragen op Contact en Catering. Leeg: geen foto, dan staan de vragen naast de kop.',
        }),
        button({
            description: 'Staat bij de vragen. Leeg: er staat geen link.',
            label: 'Link',
        }),
        {
            admin: {
                description:
                    'Aan: de vragen komen uit de lijst met vragen. Uit: je typt ze hier.',
            },
            defaultValue: true,
            label: 'Vragen uit het menu FAQ gebruiken',
            name: 'useQuestions',
            type: 'checkbox',
        },
        {
            admin: {
                condition: isFromList,
                description:
                    'Aan: je kiest de vragen hieronder. Uit: de site toont alle vragen uit de gekozen groepen.',
            },
            defaultValue: false,
            label: 'Zelf vragen kiezen',
            name: 'chooseQuestions',
            type: 'checkbox',
        },
        {
            admin: {
                condition: isWholeGroup,
                description:
                    'Alleen vragen uit deze groepen staan op de pagina. Leeg: alle vragen.',
            },
            hasMany: true,
            label: 'Groepen vragen',
            name: 'groups',
            relationTo: 'question-groups',
            type: 'relationship',
        },
        {
            admin: {
                condition: isChosen,
                description: 'Staan op de pagina, in deze volgorde.',
            },
            filterOptions: { _status: { equals: 'published' } },
            hasMany: true,
            label: 'Gekozen vragen',
            name: 'questions',
            relationTo: 'questions',
            type: 'relationship',
        },
        {
            admin: {
                condition: isTyped,
                description:
                    'De vragen en antwoorden, in deze volgorde. Google kan ze ook tonen.',
            },
            fields: [
                {
                    admin: { description: 'De regel waar je op klikt.' },
                    label: 'Vraag',
                    name: 'question',
                    required: true,
                    type: 'text',
                },
                richText({
                    description: 'Klapt open onder de vraag.',
                    label: 'Antwoord',
                    name: 'answer',
                }),
            ],
            label: 'Vragen',
            labels: { plural: 'Vragen', singular: 'Vraag' },
            name: 'items',
            type: 'array',
        },
        anchor(),
    ]),
    labels: {
        plural: 'Vragen en antwoorden',
        singular: 'Vragen en antwoorden',
    },
};
