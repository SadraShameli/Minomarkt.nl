<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\Pages\PageQuestions;
use App\ThirdParty\ACF\Reusable\ReusableFields;
use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\PostTypes\PostTypeFAQ;
use App\ThirdParty\ACF\Taxonomies\TaxonomyFAQCategories;

final class BlockAccordion extends BaseBlock
{
    public static string $blockName = 'accordion';

    public static string $blockTitle = 'Accordion';

    public static string $blockIcon = 'list-view';

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', [
                'label' => 'Titel',
                'instructions' => 'De kop boven de vragen. Leeg: er staat geen kop.',
            ])
            ->addTextarea('description', [
                'label' => 'Tekst',
                'instructions' => 'Staat onder de kop. Leeg: er staat geen tekst.',
            ])
            ->addFields(ReusableFields::image(PageQuestions::PHOTO, 'Foto', ['instructions' => 'Staat naast de vragen. Leeg: geen foto, dan staan de vragen naast de kop.']))
            ->addFields(ReusableFields::button(fieldLabel: 'Link', instructions: 'Staat bij de vragen. Leeg: er staat geen link.'))
            ->addRepeater('items', [
                'label' => 'Vragen',
                'instructions' => 'De vragen en antwoorden, in deze volgorde. Google kan ze ook tonen.',
                'layout' => 'block',
                'button_label' => 'Vraag toevoegen',
                'conditional_logic' => [
                    [
                        [
                            'field' => 'use_faqs',
                            'operator' => '==',
                            'value' => false,
                        ],
                    ],
                ],
            ])
            ->addText('question', [
                'label' => 'Vraag',
                'instructions' => 'De regel waar je op klikt.',
                'required' => true,
            ])
            ->addFields(ReusableFields::wysiwyg('answer', 'Antwoord', ['instructions' => 'Klapt open onder de vraag.']))
            ->endRepeater()
        ;
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
        $this->fields
            ->addTrueFalse('use_faqs', [
                'label' => 'Vragen uit het menu FAQ gebruiken',
                'instructions' => 'Aan: de vragen komen uit het menu FAQ. Uit: je typt ze hier.',
                'ui' => true,
                'default_value' => true,
            ])
            ->addTrueFalse('manual_selection', [
                'label' => 'Zelf vragen kiezen',
                'instructions' => 'Aan: je kiest de vragen hieronder. Uit: de site toont alle vragen uit de gekozen groepen.',
                'ui' => true,
                'conditional_logic' => [
                    [
                        [
                            'field' => 'use_faqs',
                            'operator' => '==',
                            'value' => '1',
                        ],
                    ],
                ],
            ])
            ->addTaxonomy('faq_categories', [
                'label' => 'Groepen vragen',
                'instructions' => 'Alleen vragen uit deze groepen staan op de pagina.',
                'taxonomy' => TaxonomyFAQCategories::$taxonomyName,
                'field_type' => 'multi_select',
                'return_format' => 'id',
                'multiple' => 1,
                'conditional_logic' => [
                    [
                        [
                            'field' => 'use_faqs',
                            'operator' => '==',
                            'value' => '1',
                        ],
                        [
                            'field' => 'manual_selection',
                            'operator' => '==',
                            'value' => '0',
                        ],
                    ],
                ],
            ])
            ->addRelationship('selected_faqs', [
                'label' => 'Gekozen vragen',
                'instructions' => 'Staan op de pagina, in deze volgorde.',
                'post_type' => PostTypeFAQ::$postTypeName,
                'filters' => ['search'],
                'return_format' => 'object',
                'conditional_logic' => [
                    [
                        [
                            'field' => 'use_faqs',
                            'operator' => '==',
                            'value' => '1',
                        ],
                        [
                            'field' => 'manual_selection',
                            'operator' => '==',
                            'value' => '1',
                        ],
                    ],
                ],
            ])
        ;
    }
}
