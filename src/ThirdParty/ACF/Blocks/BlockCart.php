<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\Pages\CartPageContext;
use App\ThirdParty\ACF\Base\BaseBlock;
use Timber\Timber;

final class BlockCart extends BaseBlock
{
    public static string $blockName = 'cart';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Cart';

    public static string $blockIcon = 'cart';

    /** @var array<string> */
    public static array $blockKeywords = ['cart', 'winkelmandje', 'basket'];

    /**
     * @param array<string, mixed> $context
     * @param array<string, mixed> $fields
     * @param array<string, mixed> $block
     */
    protected function renderCallback(
        array $context,
        array $fields,
        array $block,
        string $content = '',
        bool $is_preview = true,
    ): void {
        $context['body'] = CartPageContext::currentBody($is_preview);

        Timber::render('blocks/cart.twig', $context);
    }

    public static function resolveContinueShoppingUrl(): string
    {
        $overviewPage = get_field('product_overview_page', 'option');
        if ($overviewPage instanceof \WP_Post) {
            return (string) get_permalink($overviewPage->ID);
        }

        return (string) wc_get_page_permalink('shop');
    }

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('heading', [
                'label' => 'Heading',
                'default_value' => 'Winkelmandje',
            ])
            ->addTextarea('intro', [
                'label' => 'Intro tekst',
                'rows' => 2,
            ]);
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
        $this->fields
            ->addTrueFalse('show_trust_badges', [
                'label' => 'Toon trust badges',
                'default_value' => 1,
                'ui' => 1,
            ])
            ->addTrueFalse('show_cross_sells', [
                'label' => 'Toon cross-sells',
                'default_value' => 1,
                'ui' => 1,
            ]);
    }
}
