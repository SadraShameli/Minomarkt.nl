<?php

declare(strict_types=1);

namespace App\Rest;

use App\Customer\Customer;

final class WishlistController extends BaseController
{
    public function registerRoutes(): void
    {
        $this->route('wishlist', [
            [
                'methods' => 'GET',
                'callback' => [$this, 'listIds'],
                'permission_callback' => [$this, 'authorize'],
            ],
            [
                'methods' => 'POST',
                'callback' => [$this, 'add'],
                'permission_callback' => [$this, 'authorize'],
                'args' => [
                    'product_id' => ['type' => 'integer', 'required' => true, 'sanitize_callback' => 'absint'],
                    'place' => ['type' => 'integer', 'minimum' => 0],
                ],
            ],
        ]);

        $this->route('wishlist/(?P<id>\d+)', [
            'methods' => 'DELETE',
            'callback' => [$this, 'remove'],
            'permission_callback' => [$this, 'authorize'],
            'args' => [
                'id' => ['type' => 'integer', 'required' => true, 'sanitize_callback' => 'absint'],
            ],
        ]);
    }

    public function authorize(\WP_REST_Request $request): bool|\WP_Error
    {
        if (!is_user_logged_in()) {
            return $this->error('unauthorized', __('Log in om je verlanglijst te gebruiken.', 'minomarkt'), 401);
        }

        return $this->ensureNonce($request) ?? true;
    }

    public function listIds(): \WP_REST_Response
    {
        return $this->respond();
    }

    public function add(\WP_REST_Request $request): \WP_REST_Response|\WP_Error
    {
        $customer = Customer::current();
        if ($customer === null) {
            return $this->error('unauthorized', __('Niet ingelogd.', 'minomarkt'), 401);
        }

        $productId = (int) $request->get_param('product_id');
        if (!wc_get_product($productId) instanceof \WC_Product) {
            return $this->error('not_found', __('Product niet gevonden.', 'minomarkt'), 404);
        }

        $place = $request->get_param('place');
        $customer->setWishlist($customer->wishlist()->with($productId, is_int($place) ? $place : null));

        return $this->respond();
    }

    public function remove(\WP_REST_Request $request): \WP_REST_Response|\WP_Error
    {
        $customer = Customer::current();
        if ($customer === null) {
            return $this->error('unauthorized', __('Niet ingelogd.', 'minomarkt'), 401);
        }

        $customer->setWishlist($customer->wishlist()->without((int) $request->get_param('id')));

        return $this->respond();
    }

    private function respond(): \WP_REST_Response
    {
        $customer = Customer::current();
        $ids = $customer !== null ? $customer->wishlist()->productIds : [];

        return new \WP_REST_Response(['ids' => array_values($ids)]);
    }
}
