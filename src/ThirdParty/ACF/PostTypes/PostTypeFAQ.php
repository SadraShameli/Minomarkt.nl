<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\PostTypes;

use App\ThirdParty\ACF\Reusable\ReusableFields;
use App\ThirdParty\ACF\Base\BasePostType;

final class PostTypeFAQ extends BasePostType
{
    public static string $postTypeName = 'faq';

    public static string $pluralName = 'FAQs';

    public static string $singularName = 'FAQ';

    public static string $slug = 'faqs';

    public static string $menuIcon = 'dashicons-editor-help';

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addFields(ReusableFields::wysiwyg('answer', 'Answer', [
                'required' => true,
            ]))
        ;
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsRelations(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }
}
