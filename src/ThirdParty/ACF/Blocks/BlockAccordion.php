<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\Schema\FaqSchema;
use App\ThirdParty\ACF\Reusable\ReusableFields;
use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\Faq\FaqQuestions;
use App\ThirdParty\ACF\PostTypes\PostTypeFAQ;
use App\ThirdParty\ACF\Taxonomies\TaxonomyFAQCategories;
use Timber\Timber;

final class BlockAccordion extends BaseBlock
{
    public static string $blockName = 'accordion';

    public static string $blockTitle = 'Accordion';

    public static string $blockIcon = 'list-view';

    protected function renderCallback(
        array $context,
        array $fields,
        array $block,
        string $content = '',
        bool $is_preview = true,
    ): void {
        if ($fields['use_faqs'] ?? false) {
            $context['items'] = FaqQuestions::fromPosts(
                ($fields['manual_selection'] ?? false) ? (array) ($fields['selected_faqs'] ?: []) : [],
                (array) ($fields['faq_categories'] ?: []),
            );
        } else {
            $context['items'] = $fields['items'] ?? [];
        }

        if (empty($context['items'])) {
            return;
        }

        $context['schema'] = FaqSchema::build($context['items']);

        Timber::render('blocks/accordion.twig', $context);
    }

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('subtitle', [
                'label' => 'Subtitle',
            ])
            ->addText('title', [
                'label' => 'Title',
            ])
            ->addTextarea('description', [
                'label' => 'Description',
            ])
            ->addFields(ReusableFields::button())
            ->addRepeater('items', [
                'label' => 'Items',
                'layout' => 'block',
                'button_label' => 'Add Item',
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
                'label' => 'Question',
                'required' => true,
            ])
            ->addFields(ReusableFields::wysiwyg('answer', 'Answer'))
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
                'label' => 'Use FAQ Posts',
                'ui' => true,
                'default_value' => true,
            ])
            ->addTrueFalse('manual_selection', [
                'label' => 'Manual FAQ Selection',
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
                'label' => 'FAQ Categories',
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
                'label' => 'Select FAQs',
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
