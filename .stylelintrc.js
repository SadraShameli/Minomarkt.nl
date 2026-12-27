const TAILWIND_AT_RULES = [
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

const config = {
    extends: 'stylelint-config-recommended',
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
    plugins: ['stylelint-order'],
    rules: {
        'at-rule-no-unknown': [true, { ignoreAtRules: TAILWIND_AT_RULES }],
        'at-rule-prelude-no-invalid': [
            true,
            { ignoreAtRules: ['apply', 'import', 'media'] },
        ],
        'color-named': 'never',
        'color-no-hex': true,
        'declaration-property-value-disallowed-list': {
            '/./': [MIX_WITHOUT_TWO_COLOR_TOKENS],
        },
        'function-disallowed-list': COLOR_FUNCTIONS,
        'nesting-selector-no-missing-scoping-root': [
            true,
            { ignoreAtRules: ['custom-variant', 'utility'] },
        ],
        'no-invalid-position-declaration': [
            true,
            { ignoreAtRules: ['utility'] },
        ],
        'order/order': [['custom-properties', 'declarations', 'rules']],
        'order/properties-alphabetical-order': true,
        'selector-class-pattern':
            '^(?:[a-z][a-z0-9]*(?:-[a-z0-9]+)*|nestedListItem)$',
    },
};

export default config;
