<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\Helpers\OrderChoicePlacement;
use App\Core\Cache\EdgeCacheTag;
use App\Helpers\ProductArchiveContext;
use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\Reusable\ReusableFields;
use App\ThirdParty\Facet\ProductOverviewSettings;
use App\ThirdParty\Facet\ProductOverviewSettingsResolver;
use App\ThirdParty\Facet\ProductOverviewToggle;
use Timber\Timber;

final class BlockProductOverview extends BaseBlock
{
    public static string $blockName = 'product-overview';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Product Overview';

    public static string $blockIcon = 'products';

    protected function renderCallback(
        array $context,
        array $fields,
        array $block,
        string $content = '',
        bool $is_preview = true,
    ): void {
        if (!$is_preview) {
            EdgeCacheTag::ProductCatalogue->tag();
        }
        $settings = ProductOverviewSettings::fromBlockData($fields);
        ProductOverviewSettingsResolver::remember($settings);

        $context['fields'][ProductOverviewSettings::PRIORITY_CATEGORIES_FIELD] = $settings->priorityCategoryIds;
        $contentValue = $fields['content'] ?? '';
        $context['overviewContent'] = is_string($contentValue) ? wp_kses_post($contentValue) : '';
        $context['dishesAnchor'] = OrderChoicePlacement::DISHES_ANCHOR;

        $archiveHeading = ProductArchiveContext::heading();
        if ($archiveHeading !== null) {
            $context['fields']['title'] = $archiveHeading;
            $context['overviewContent'] = ProductArchiveContext::description() ?? '';
        }

        Timber::render('blocks/product-overview.twig', $context);
    }

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', [
                'label' => 'Title',
                'conditional_logic' => [
                    [
                        [
                            'field' => 'show_content',
                            'operator' => '==',
                            'value' => '1',
                        ],
                    ],
                ],
            ])
            ->addTextarea('content', [
                'label' => 'Content',
                'conditional_logic' => [
                    [
                        [
                            'field' => 'show_content',
                            'operator' => '==',
                            'value' => '1',
                        ],
                    ],
                ],
            ])
        ;
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
        $this->fields
            ->addTrueFalse('show_content', [
                'label' => 'Show Content',
                'default_value' => 1,
                'ui' => 1,
            ])
        ;

        foreach (ProductOverviewToggle::cases() as $toggle) {
            $this->fields->addTrueFalse($toggle->value, [
                'label' => $toggle->label(),
                'default_value' => 1,
                'ui' => 1,
            ]);
        }

        $this->fields
            ->addTaxonomy(ProductOverviewSettings::PRIORITY_CATEGORIES_FIELD, [
                'label' => 'Priority Categories',
                'taxonomy' => 'product_cat',
                'field_type' => 'multi_select',
                'return_format' => 'id',
                'add_term' => 0,
                'save_terms' => 0,
                'load_terms' => 0,
                'allow_null' => 0,
            ])
        ;
    }
}
