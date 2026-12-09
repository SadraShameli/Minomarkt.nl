<?php

declare(strict_types=1);

namespace App\Rest;

use App\Core\RateLimit\RateLimitScope;
use App\Helpers\AllergenConflict;
use App\ThirdParty\Woo\ProductOptions\OptionGroupRegistry;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;

final class ProductOptionsController extends BaseController
{
    private readonly OptionGroupRegistry $registry;

    public function __construct(?OptionGroupRegistry $registry = null)
    {
        $this->registry = $registry ?? ProductOptions::registry();
    }

    public function registerRoutes(): void
    {
        $this->route('products/(?P<id>\d+)/options', [
            'methods' => 'GET',
            'callback' => [$this, 'getOptions'],
            'permission_callback' => [$this, 'authorize'],
            'args' => [
                'id' => [
                    'type' => 'integer',
                    'required' => true,
                ],
            ],
        ]);
    }

    public function authorize(): bool|\WP_Error
    {
        return $this->ensureWithinRate(RateLimitScope::ProductOptions) ?? true;
    }

    /**
     * @return \WP_REST_Response|\WP_Error
     */
    public function getOptions(\WP_REST_Request $request)
    {
        $productId = (int) $request->get_param('id');
        $product = wc_get_product($productId);
        if (!$product instanceof \WC_Product) {
            return $this->error('not_found', __('Product niet gevonden.', 'minomarkt'), 404);
        }

        $groups = array_map(
            static fn ($group): array => $group->toArray(),
            $this->registry->getForProduct($productId),
        );

        return new \WP_REST_Response([
            'productId' => $productId,
            'basePrice' => (float) $product->get_price(),
            'groups' => $groups,
            'userAllergenIds' => AllergenConflict::userAllergenIds(),
        ]);
    }
}
