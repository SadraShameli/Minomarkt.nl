<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\PostTypes;

use App\Core\Content\PostType;
use App\ThirdParty\ACF\Base\BasePostType;

final class PostTypeKnowledgeBase extends BasePostType
{
    public static string $postTypeName = PostType::KnowledgeBase->value;

    public static string $pluralName = 'Kennisbank';

    public static string $singularName = 'Kennisbankartikel';

    public static string $slug = 'kennisbank';

    public static string $menuIcon = 'dashicons-book-alt';

    public static bool $public = true;

    public static bool $publiclyQueryable = true;

    /** @var array<string> */
    public static array $supports = ['editor', 'excerpt', 'revisions', 'author'];

    protected function addFieldsContent(): void
    {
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
