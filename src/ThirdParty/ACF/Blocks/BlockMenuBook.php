<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\Core\Content\PostType;
use App\ThirdParty\ACF\Blocks\MenuBook\MenuFragment;
use App\Core\Config\OptionsRepository;
use App\Product\ProductLabel;
use App\Schema\MenuSchema;
use App\Schema\RestaurantSchema;
use App\Listing\ListRow;
use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\Blocks\MenuBook\MenuBookCategoryFetcher;
use App\ThirdParty\ACF\Blocks\MenuBook\MenuBookProductFormatter;
use App\ThirdParty\ACF\Blocks\MenuBook\MenuCategory;
use App\ThirdParty\ACF\Blocks\MenuBook\MenuPanel;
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

        $categories = MenuCategory::listOf($sections);
        $context['categories'] = $categories;
        $context['rows'] = array_map(static fn (MenuCategory $category): ListRow => $category->row(), $categories);
        $context['panels'] = MenuPanel::listOf($categories);
        $context['showsAllergens'] = (bool) ($fields['show_allergens'] ?? true);
        $context['labels'] = ProductLabel::cases();

        $menu = (new MenuSchema($sections, (bool) ($fields['show_ingredients'] ?? true)))->build();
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
                'label' => 'Welke categorieën',
                'instructions' => 'Automatisch: alle categorieën. Zelf kiezen: de lijst hieronder bepaalt de volgorde, de maten en de gerechten; een categorie met gerechten die niet in de lijst staat, komt vanzelf achteraan. Een categorie weglaten doe je bij Producten > Categorieën, met Hier niet tonen.',
                'choices' => [
                    'automatic' => 'Automatisch (alle categorieën)',
                    'manual' => 'Zelf kiezen',
                ],
                'default_value' => 'automatic',
                'return_format' => 'value',
                'allow_null' => false,
            ])
            ->addRepeater('manual_categories', [
                'label' => 'Categorieën',
                'instructions' => 'Staan op de menukaart, in deze volgorde.',
                'min' => 0,
                'layout' => 'block',
                'button_label' => 'Categorie toevoegen',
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
                'label' => 'Categorie',
                'instructions' => 'De naam staat boven de gerechten.',
                'taxonomy' => 'product_cat',
                'field_type' => 'select',
                'allow_null' => false,
                'return_format' => 'id',
                'multiple' => false,
                'required' => true,
            ])
            ->addPostObject('header_column', [
                'label' => 'Kolom met keuzes',
                'instructions' => 'De keuzes die als kolommen met prijzen naast de gerechten staan. Leeg: gewone prijzen.',
                'post_type' => ['mino_option_group'],
                'return_format' => 'id',
                'allow_null' => 1,
                'ui' => 1,
            ])
            ->addRelationship('meta_group', [
                'label' => 'Extra keuzes',
                'instructions' => 'Staan bij de categorie, bijvoorbeeld sauzen.',
                'post_type' => ['mino_option_group'],
                'return_format' => 'id',
                'min' => 0,
            ])
            ->addRelationship('products', [
                'label' => 'Gerechten',
                'instructions' => 'Alleen deze gerechten, in deze volgorde. Leeg: alle gerechten van de categorie.',
                'post_type' => [PostType::Product->value],
                'filters' => ['search', 'taxonomy'],
                'return_format' => 'id',
                'min' => 0,
            ])
            ->addTrueFalse('is_tall', [
                'label' => 'Hoog vak op het scherm',
                'instructions' => 'Alleen voor het scherm in de zaak: deze categorie krijgt een hoog vak.',
                'ui' => true,
                'default_value' => false,
            ])
            ->endRepeater()
        ;
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
        $this->fields
            ->addTrueFalse('show_ingredients', [
                'label' => 'Ingrediënten tonen',
                'instructions' => 'Staan onder de naam van het gerecht.',
                'ui' => true,
                'default_value' => true,
            ])
            ->addTrueFalse('show_allergens', [
                'label' => 'Allergenen tonen',
                'instructions' => 'De uitleg en de allergenen op de menukaart.',
                'ui' => true,
                'default_value' => true,
            ]);
    }
}
