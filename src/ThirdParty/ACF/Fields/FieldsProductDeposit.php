<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Fields;

use App\Core\Content\PostType;
use App\Product\DepositClass;
use App\Product\Product;
use App\ThirdParty\ACF\Base\BaseFields;

final class FieldsProductDeposit extends BaseFields
{
    public static string $location = 'post_type';

    public static string $locationSlug = PostType::Product->value;

    public static string $locationName = 'Product Deposit';

    protected function addFields(): void
    {
        $choices = [];
        foreach (DepositClass::cases() as $class) {
            $choices[$class->value] = $class->label();
        }

        $this->fields
            ->addSelect(Product::FIELD_DEPOSIT_CLASS, [
                'label' => 'Statiegeld',
                'instructions' => sprintf('Statiegeld per stuk van deze drank. Laat op "%s" staan voor alle andere producten.', DepositClass::None->label()),
                'choices' => $choices,
                'default_value' => DepositClass::None->value,
                'allow_null' => 0,
                'return_format' => 'value',
            ])
        ;
    }
}
