<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\Helpers\CheckoutContext;
use App\ThirdParty\ACF\Base\BaseBlock;
use Timber\Timber;

final class BlockCheckout extends BaseBlock
{
    public static string $blockName = 'checkout';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Checkout';

    public static string $blockIcon = 'cart';

    /** @var array<string> */
    public static array $blockKeywords = ['checkout', 'afrekenen', 'order'];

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
        $context['heading'] = $fields['heading'] ?? __('Afrekenen', 'minomarkt');
        $context['intro'] = $fields['intro'] ?? '';
        $context['showTrustBadges'] = (bool) ($fields['show_trust_badges'] ?? true);
        $context['continueShoppingUrl'] = BlockCart::resolveContinueShoppingUrl();

        if ($is_preview || is_admin() || (defined('REST_REQUEST') && REST_REQUEST)) {
            return;
        }

        $context['checkout'] = CheckoutContext::build();

        Timber::render('blocks/checkout.twig', $context);
    }

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('heading', [
                'label' => 'Heading',
                'default_value' => 'Afrekenen',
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
            ]);
    }
}
