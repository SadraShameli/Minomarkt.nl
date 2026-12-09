<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\Core\WooContext;
use App\Helpers\CartContext;
use App\Helpers\WcNotices;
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
        $context['heading'] = $fields['heading'] ?? __('Winkelmandje', 'minomarkt');
        $context['intro'] = $fields['intro'] ?? '';
        $context['showTrustBadges'] = (bool) ($fields['show_trust_badges'] ?? true);
        $context['showCrossSells'] = (bool) ($fields['show_cross_sells'] ?? true);
        $context['continueShoppingUrl'] = self::resolveContinueShoppingUrl();

        if (!$is_preview && WooContext::cart()?->is_empty() === false) {
            do_action('woocommerce_check_cart_items');
        }

        $context['mino_cart'] = CartContext::build();
        $context['noticesHtml'] = $is_preview ? '' : WcNotices::render();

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
