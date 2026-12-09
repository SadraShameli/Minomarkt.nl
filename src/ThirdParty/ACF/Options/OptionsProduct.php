<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Options;

use App\ThirdParty\ACF\Base\BaseOptions;
use App\ThirdParty\ACF\Reusable\ReusableFields;

final class OptionsProduct extends BaseOptions
{
    public static string $pageTitle = 'Product Settings';

    public static string $menuTitle = 'Product';

    public static string $menuSlug = 'product';

    protected bool $isMain = false;

    protected function getParentSlug(): string
    {
        return OptionsGeneral::$menuSlug;
    }

    protected function addFields(): void
    {
        $this->fields
            ->addGroup('product', [
                'label' => 'Product',
            ])
            ->addFields(ReusableFields::tabContent())
            ->endGroup();
    }
}
