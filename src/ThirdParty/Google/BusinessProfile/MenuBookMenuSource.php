<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile;

use App\Helpers\HtmlText;
use App\Product\Product;
use App\ThirdParty\Woo\ProductOptions\CatalogPrice;
use App\ThirdParty\Woo\ProductOptions\CatalogPrices;
use App\ThirdParty\Woo\ProductOptions\CatalogPriceUnavailable;
use App\ThirdParty\ACF\Blocks\MenuBook\MenuBookCategoryFetcher;
use App\ThirdParty\Google\BusinessProfile\Payload\DietaryRestriction;
use App\ThirdParty\Google\BusinessProfile\Payload\FoodMenu;
use App\ThirdParty\Google\BusinessProfile\Payload\FoodMenuItem;
use App\ThirdParty\Google\BusinessProfile\Payload\FoodMenuItemAttributes;
use App\ThirdParty\Google\BusinessProfile\Payload\FoodMenuItemOption;
use App\ThirdParty\Google\BusinessProfile\Payload\FoodMenuSection;
use App\ThirdParty\Google\BusinessProfile\Payload\MenuLabel;
use App\ThirdParty\Google\BusinessProfile\Payload\Money;
use App\ThirdParty\Google\BusinessProfile\Payload\Spiciness;

final readonly class MenuBookMenuSource implements FoodMenuSource
{
    private const int MAX_PRICE_DECIMALS = 9;

    public function __construct(private int $pageId, private MenuBookCategoryFetcher $categories, private CatalogPrices $prices)
    {
    }

    public function build(): FoodMenu
    {
        $sourceSections = $this->categories->sectionsForPage($this->pageId);
        $sections = [];

        foreach ($sourceSections as $section) {
            $parentName = is_string($section['name'] ?? null) ? HtmlText::plain($section['name']) : '';
            $subsections = $section['subsections'] ?? null;
            if (!is_array($subsections)) {
                throw new MenuValidationFailed('de menupagina bevat een ongeldige categorie.');
            }

            foreach ($subsections as $subsection) {
                if (!is_array($subsection) || !is_string($subsection['name'] ?? null) || !is_array($subsection['products'] ?? null)) {
                    throw new MenuValidationFailed('de menupagina bevat een ongeldige subcategorie.');
                }

                $name = HtmlText::plain($subsection['name']);
                $label = $parentName !== '' && $parentName !== $name ? $parentName . ': ' . $name : $name;
                $description = is_string($subsection['description'] ?? null) ? $subsection['description'] : '';
                $items = [];
                foreach ($subsection['products'] as $row) {
                    $productId = is_array($row) ? ($row['id'] ?? null) : null;
                    $product = is_numeric($productId) ? Product::find((int) $productId) : null;
                    if ($product === null) {
                        throw new MenuValidationFailed('een product van de menupagina kan niet worden geladen.');
                    }
                    array_push($items, ...$this->items($product));
                }
                if ($items !== []) {
                    $sections[] = new FoodMenuSection(new MenuLabel($label, $description), $items);
                }
            }
        }

        if ($sections === []) {
            throw new MenuValidationFailed('de ingestelde menupagina ontbreekt, bevat niet precies één Menu Book-blok of heeft geen zichtbare producten.');
        }

        $url = get_permalink($this->pageId);
        if (!is_string($url) || $url === '') {
            throw new MenuValidationFailed('de menupagina heeft geen publieke URL.');
        }

        return new FoodMenu(new MenuLabel((string) get_the_title($this->pageId)), $url, $sections);
    }

    /**
     * @return list<FoodMenuItem>
     */
    private function items(Product $product): array
    {
        $wc = $product->wc();
        if (!$wc->is_visible() || $product->isPreorder()) {
            return [];
        }

        $diets = DietaryRestriction::forProduct($product->id());
        $spiciness = Spiciness::forProduct($product->id());
        if (!$wc instanceof \WC_Product_Variable) {
            return [$this->pricedItem($wc, $product->blurb(), $diets, $spiciness)];
        }

        $items = [];
        foreach ($wc->get_visible_children() as $variationId) {
            $variation = wc_get_product($variationId);
            if (!$variation instanceof \WC_Product_Variation) {
                throw new MenuValidationFailed('een productvariant kan niet worden geladen.');
            }
            if ($variation->variation_is_visible()) {
                $items[] = $this->pricedItem($variation, $product->blurb(), $diets, $spiciness);
            }
        }

        return $items;
    }

    /** @param list<DietaryRestriction> $diets */
    private function pricedItem(\WC_Product $product, string $description, array $diets, ?Spiciness $spiciness): FoodMenuItem
    {
        try {
            $choices = $this->prices->priceDrivingChoices($product);

            return new FoodMenuItem(
                MenuLabel::pricedItem($product->get_name(), $choices[0]->label, $description),
                $this->attributes($product, $choices[0], $diets, $spiciness),
                array_map(
                    fn (CatalogPrice $choice): FoodMenuItemOption => new FoodMenuItemOption(
                        MenuLabel::pricedItem($product->get_name(), $choice->label, ''),
                        $this->attributes($product, $choice, $diets, $spiciness),
                    ),
                    array_slice($choices, 1),
                ),
            );
        } catch (CatalogPriceUnavailable $error) {
            throw new MenuValidationFailed($error->getMessage());
        }
    }

    /** @param list<DietaryRestriction> $diets */
    private function attributes(\WC_Product $product, CatalogPrice $choice, array $diets, ?Spiciness $spiciness): FoodMenuItemAttributes
    {
        $price = number_format(
            $choice->display($product)->amount,
            min(self::MAX_PRICE_DECIMALS, max(0, wc_get_price_decimals())),
            '.',
            '',
        );

        return new FoodMenuItemAttributes(new Money(get_woocommerce_currency(), $price), $diets, $spiciness);
    }
}
