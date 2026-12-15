<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Blocks\MenuBook\MenuFragment;
use App\Core\Config\OptionsRepository;
use App\Product\ProductLabel;
use App\Schema\MenuSchema;
use App\Schema\RestaurantSchema;
use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\Blocks\MenuBook\MenuBookCategoryFetcher;
use App\ThirdParty\ACF\Blocks\MenuBook\MenuBookProductFormatter;
use App\ThirdParty\ACF\Reusable\ReusableFields;
use Timber\Timber;

final class BlockMenuBook extends BaseBlock
{
    public static string $blockName = 'menu-book';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Menu Book';

    public static string $blockIcon = 'book';

    public static array $blockKeywords = ['menu', 'restaurant', 'food', 'products'];

    private MenuBookCategoryFetcher $fetcher;

    public function __construct()
    {
        parent::__construct();

        $this->fetcher = new MenuBookCategoryFetcher(new MenuBookProductFormatter(storefront: true));
    }

    protected function renderCallback(
        array $context,
        array $fields,
        array $block,
        string $content = '',
        bool $is_preview = true,
    ): void {
        echo MenuFragment::Book->render($is_preview, $fields, fn (): string => $this->renderMenu($context, $fields, $is_preview));
    }

    /**
     * @param array<string, mixed> $context
     * @param array<string, mixed> $fields
     */
    private function renderMenu(array $context, array $fields, bool $is_preview): string
    {
        $sections = $this->fetcher->sectionsFor($fields);

        $context['sections'] = $sections;
        $context['show_images'] = $fields['show_images'] ?? true;
        $context['show_allergens'] = $fields['show_allergens'] ?? true;
        $context['show_ingredients'] = $fields['show_ingredients'] ?? true;
        $context['uppercase_product_names'] = $fields['uppercase_product_names'] ?? false;
        $context['background_image'] = $fields['background_image'] ?? null;
        $context['show_header'] = $fields['show_header'] ?? true;
        $context['menu_title'] = $fields['menu_title'] ?? 'MENU';
        $context['restaurant_label'] = $fields['restaurant_label'] ?? '';
        $context['decorative_images'] = $fields['decorative_images'] ?? [];
        $context['label_legend'] = ProductLabel::cases();

        $menu = (new MenuSchema($sections, (bool) $context['show_ingredients']))->build();
        $context['schema'] = !$is_preview && $menu !== null ? [
            '@context' => 'https://schema.org',
            '@graph' => [
                $menu,
                (new RestaurantSchema(OptionsRepository::instance()->restaurant(), MenuSchema::nodeId()))->build(),
            ],
        ] : null;

        return (string) Timber::compile('blocks/menu-book.twig', $context);
    }

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addSelect('selection_mode', [
                'label' => 'Selection Mode',
                'choices' => [
                    'automatic' => 'Automatic (All Categories)',
                    'manual' => 'Manual Selection',
                ],
                'default_value' => 'automatic',
                'return_format' => 'value',
                'allow_null' => false,
            ])
            ->addRepeater('manual_categories', [
                'label' => 'Categories',
                'min' => 0,
                'layout' => 'block',
                'button_label' => 'Add Category',
                'conditional_logic' => [
                    [
                        [
                            'field' => 'selection_mode',
                            'operator' => '==',
                            'value' => 'manual',
                        ],
                    ],
                ],
            ])
            ->addTaxonomy('category', [
                'label' => 'Category',
                'taxonomy' => 'product_cat',
                'field_type' => 'select',
                'allow_null' => false,
                'return_format' => 'id',
                'multiple' => false,
                'required' => true,
            ])
            ->addPostObject('header_column', [
                'label' => 'Header Column',
                'post_type' => ['mino_option_group'],
                'return_format' => 'id',
                'allow_null' => 1,
                'ui' => 1,
            ])
            ->addRelationship('meta_group', [
                'label' => 'Meta groups',
                'post_type' => ['mino_option_group'],
                'return_format' => 'id',
                'min' => 0,
            ])
            ->addRelationship('products', [
                'label' => 'Products',
                'post_type' => ['product'],
                'filters' => ['search', 'taxonomy'],
                'return_format' => 'id',
                'min' => 0,
            ])
            ->addTrueFalse('is_tall', [
                'label' => 'Is Tall',
                'ui' => true,
                'default_value' => false,
            ])
            ->endRepeater()
        ;
    }

    protected function addFields(): void
    {
        $this->fields
            ->addTab('header', [
                'label' => 'Header',
            ])
            ->addField('header_image', 'focuspoint', [
                'label' => 'Header Image',
                'preview_size' => 'medium',
            ])
            ->addTrueFalse('show_header', [
                'label' => 'Show Header',
                'ui' => true,
                'default_value' => true,
            ])
            ->addTrueFalse('show_header_left_bg', [
                'label' => 'Show Header Left Background',
                'ui' => true,
                'default_value' => true,
            ])
            ->addTrueFalse('show_header_right_bg', [
                'label' => 'Show Header Right Background',
                'ui' => true,
                'default_value' => true,
            ])
        ;
    }

    protected function addFieldsSettings(): void
    {
        $this->fields
            ->addFields(ReusableFields::image('background_image', 'Background Image'))
            ->addTrueFalse('show_images', [
                'label' => 'Show Product Images',
                'ui' => true,
                'default_value' => true,
            ])
            ->addTrueFalse('show_ingredients', [
                'label' => 'Show Ingredients',
                'ui' => true,
                'default_value' => true,
            ])
            ->addTrueFalse('show_allergens', [
                'label' => 'Show Allergens',
                'ui' => true,
                'default_value' => true,
            ])
            ->addTrueFalse('uppercase_product_names', [
                'label' => 'Uppercase Product Names',
                'ui' => true,
                'default_value' => false,
            ]);
    }
}
