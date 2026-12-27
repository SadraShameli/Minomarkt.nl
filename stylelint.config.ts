import type { Config } from 'stylelint';

const TAILWIND_RULES = [
    'apply',
    'config',
    'custom-variant',
    'plugin',
    'reference',
    'source',
    'theme',
    'utility',
    'variant',
];

const TAILWIND_FUNCTIONS = ['--alpha', '--spacing', '--value', '--modifier'];

const COLOR_FUNCTIONS = [
    'color',
    'hsl',
    'hsla',
    'hwb',
    'lab',
    'lch',
    'oklab',
    'oklch',
    'rgb',
    'rgba',
];

const MIX_WITHOUT_TWO_COLOR_TOKENS =
    /color-mix\((?!\s*in srgb,\s*var\(--color-[\w-]+\) \d+%,\s*var\(--color-[\w-]+\)\s*\))/i;

const NOTHING = /(?!)/;

const config: Config = {
    ignoreDisables: true,
    ignoreFiles: [
        '**/.medusa/**',
        '**/.next/**',
        '**/dist/**',
        '**/node_modules/**',
        'playwright-report/**',
    ],
    overrides: [
        {
            files: ['packages/theme/src/{colors,tokens}.css'],
            rules: {
                'color-named': null,
                'color-no-hex': null,
                'declaration-property-value-disallowed-list': null,
                'function-disallowed-list': null,
            },
        },
    ],
    rules: {
        'at-rule-no-unknown': [true, { ignoreAtRules: TAILWIND_RULES }],
        'block-no-empty': true,
        'color-named': 'never',
        'color-no-hex': true,
        'color-no-invalid-hex': true,
        'comment-pattern': NOTHING,
        'custom-property-no-missing-var-function': true,
        'declaration-block-no-duplicate-custom-properties': true,
        'declaration-block-no-duplicate-properties': true,
        'declaration-block-no-shorthand-property-overrides': true,
        'declaration-property-value-disallowed-list': {
            '/./': [MIX_WITHOUT_TWO_COLOR_TOKENS],
        },
        'font-family-no-duplicate-names': true,
        'function-calc-no-unspaced-operator': true,
        'function-disallowed-list': COLOR_FUNCTIONS,
        'function-no-unknown': [true, { ignoreFunctions: TAILWIND_FUNCTIONS }],
        'keyframe-block-no-duplicate-selectors': true,
        'media-feature-name-no-unknown': true,
        'no-duplicate-at-import-rules': true,
        'no-duplicate-selectors': true,
        'no-empty-source': true,
        'no-invalid-double-slash-comments': true,
        'no-irregular-whitespace': true,
        'property-no-unknown': true,
        'selector-class-pattern':
            '^(?:[a-z][a-z0-9]*(?:-[a-z0-9]+)*|nestedListItem)$',
        'selector-max-id': 0,
        'selector-pseudo-class-no-unknown': true,
        'selector-pseudo-element-no-unknown': true,
        'selector-type-no-unknown': [true, { ignore: ['custom-elements'] }],
        'string-no-newline': true,
        'unit-no-unknown': true,
    },
};

export default config;
