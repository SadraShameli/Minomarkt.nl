<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

use App\Core\Bootable;
use App\Helpers\AllergenConflict;

final class AllergenCartValidator implements Bootable
{
    public function boot(): void
    {
        add_filter('woocommerce_add_to_cart_validation', [$this, 'validate'], 20, 2);
    }

    public function validate(bool $passed, int $productId): bool
    {
        if (!$passed) {
            return false;
        }

        $ids = wp_get_post_terms($productId, 'allergen', ['fields' => 'ids']);
        if (is_wp_error($ids) || $ids === []) {
            return true;
        }

        $conflictIds = AllergenConflict::conflictingIds($ids);
        if ($conflictIds === []) {
            return true;
        }

        $names = AllergenConflict::namesFor($conflictIds);
        wc_add_notice(
            sprintf(
                __('Dit product bevat allergenen die je wilt vermijden: %s.', 'minomarkt'),
                esc_html(implode(', ', $names))
            ),
            'error'
        );

        return false;
    }
}
