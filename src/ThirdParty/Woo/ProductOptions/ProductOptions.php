<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

use App\Core\Bootable;

final class ProductOptions implements Bootable
{
    private static ?OptionGroupRegistry $registry = null;

    private static ?OptionValidator $validator = null;

    private static ?OptionPriceCalculator $calculator = null;

    private static ?OptionInventory $inventory = null;

    private static ?CatalogPrices $prices = null;

    public function boot(): void
    {
        $registry = self::registry();
        $validator = self::validator();
        $calculator = self::calculator();

        new ProductOptionsPipeline($registry, $validator, $calculator, self::inventory());
        new StoreApiValidator($validator, self::inventory());
    }

    public static function registry(): OptionGroupRegistry
    {
        return self::$registry ??= new OptionGroupRegistry();
    }

    public static function validator(): OptionValidator
    {
        return self::$validator ??= new OptionValidator(self::registry());
    }

    public static function calculator(): OptionPriceCalculator
    {
        return self::$calculator ??= new OptionPriceCalculator();
    }

    public static function prices(): CatalogPrices
    {
        return self::$prices ??= new CatalogPrices(self::registry());
    }

    public static function inventory(): OptionInventory
    {
        return self::$inventory ??= new OptionInventory(self::registry(), self::validator());
    }
}
