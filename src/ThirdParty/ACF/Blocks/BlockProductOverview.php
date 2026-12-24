<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Base\BaseBlock;

final class BlockProductOverview extends BaseBlock
{
    public const string PRIORITY_CATEGORIES_FIELD = 'priority_categories';

    public static string $blockName = 'product-overview';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Product Overview';

    public static string $blockIcon = 'products';

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', [
                'label' => 'Titel',
                'instructions' => 'De kop van de tekst onder de lijst met gerechten.',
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
                'label' => 'Tekst',
                'instructions' => 'Staat onder die kop, lager op de pagina.',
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
                'label' => 'Titel en tekst tonen',
                'instructions' => 'Uit: het deel met de titel en de tekst blijft weg.',
                'default_value' => 1,
                'ui' => 1,
            ])
        ;

        $this->fields
            ->addTaxonomy(self::PRIORITY_CATEGORIES_FIELD, [
                'label' => 'Volgorde van de categorieën',
                'instructions' => 'Gerechten uit deze categorieën staan vooraan in de lijst, in deze volgorde.',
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
