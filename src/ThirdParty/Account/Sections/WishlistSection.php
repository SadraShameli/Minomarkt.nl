<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\Sections;

use App\Customer\Customer;
use App\Helpers\PanelTone;
use App\Shop\ShopFacts;
use App\ThirdParty\Account\AbstractAccountSection;
use App\ThirdParty\Account\View\AccountPage;
use App\ThirdParty\Account\View\SectionDrawing;
use App\ThirdParty\Account\View\SectionHeading;
use App\ThirdParty\Account\View\WishlistView;

final class WishlistSection extends AbstractAccountSection
{
    public const SLUG = 'verlanglijst';

    public function slug(): string
    {
        return self::SLUG;
    }

    public function label(): string
    {
        return __('Verlanglijst', 'minomarkt');
    }

    public function icon(): string
    {
        return 'line/heart';
    }

    public function priority(): int
    {
        return 50;
    }

    public function heading(): SectionHeading
    {
        return new SectionHeading(
            $this->label(),
            __('Bewaar je favoriete producten om ze later snel terug te vinden en te bestellen.', 'minomarkt'),
        );
    }

    public function tone(): PanelTone
    {
        return PanelTone::Warm;
    }

    public function drawing(): SectionDrawing
    {
        return SectionDrawing::Heart;
    }

    public function render(string $subpath): AccountPage
    {
        return $this->view('woocommerce/myaccount/wishlist.twig', [
            'view' => new WishlistView($this->products(), ShopFacts::shopUrl()),
        ]);
    }

    /**
     * @return array<int, \WC_Product>
     */
    private function products(): array
    {
        $customer = Customer::current();
        $ids = $customer !== null ? $customer->wishlist()->productIds : [];

        $products = [];
        foreach ($ids as $id) {
            $product = wc_get_product($id);
            if ($product instanceof \WC_Product && $product->is_visible()) {
                $products[] = $product;
            }
        }

        return $products;
    }
}
