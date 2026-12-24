<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Fields;

use App\Core\Content\PostType;
use App\ThirdParty\ACF\Base\BaseFields;
use App\ThirdParty\ACF\Reusable\ReusableFields;

final class FieldsProduct extends BaseFields
{
    public static string $location = 'post_type';

    public static string $locationSlug = PostType::Product->value;

    public static string $locationName = 'Product';

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addFields(ReusableFields::tabContent())
            ->addTextarea('how_to_use', [
                'label'      => 'Gebruiksaanwijzing',
                'rows'       => 4,
                'allow_null' => 1,
            ]);
    }

    protected function addFields(): void
    {
        $this->addFieldsContent();
    }

    protected function addFieldsRelations(): void
    {
        $this->fields
            ->addFields(ReusableFields::tabRelations())
            ->addText('fallbacks_fallback_related_title', [
                'label'      => 'Related Products Title',
                'allow_null' => 1,
            ])
            ->addTextarea('fallbacks_fallback_related_text', [
                'label'      => 'Related Products Text',
                'rows'       => 3,
                'allow_null' => 1,
            ])
            ->addLink('fallbacks_fallback_related_link', [
                'label'      => 'Related Products Button',
                'allow_null' => 1,
            ]);
    }

    protected function addFieldsSettings(): void
    {
    }
}
