<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Fields;

use App\Core\Content\PostType;
use App\Product\Product;
use App\ThirdParty\ACF\Base\BaseFields;

final class FieldsProductPreorder extends BaseFields
{
    public static string $location = 'post_type';

    public static string $locationSlug = PostType::Product->value;

    public static string $locationName = 'Product Preorder';

    protected function addFields(): void
    {
        $this->fields
            ->addTab('preorder', [
                'label' => 'Voorbestelling',
            ])
            ->addDatePicker(Product::FIELD_PREORDER_PICKUP_DATE, [
                'label' => 'Afhaaldatum voorbestelling',
                'instructions' => 'Leeg = gewoon product. Ingevuld = alleen af te halen op deze datum; de voorraad is de capaciteit voor die dag.',
                'display_format' => 'd-m-Y',
                'return_format' => 'Y-m-d',
                'first_day' => 1,
            ])
            ->addDateTimePicker(Product::FIELD_PREORDER_ORDER_UNTIL, [
                'label' => 'Bestellen kan tot',
                'display_format' => 'd-m-Y H:i',
                'return_format' => 'Y-m-d H:i:s',
                'first_day' => 1,
                'required' => 1,
                'conditional_logic' => [[
                    ['field' => Product::FIELD_PREORDER_PICKUP_DATE, 'operator' => '!=empty'],
                ]],
            ])
        ;
    }
}
