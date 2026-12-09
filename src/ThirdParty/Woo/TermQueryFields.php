<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

enum TermQueryFields: string
{
    case All = 'all';
    case AllWithObjectId = 'all_with_object_id';
    case Ids = 'ids';
    case TermTaxonomyIds = 'tt_ids';
    case Names = 'names';
    case Slugs = 'slugs';
    case IdToName = 'id=>name';
    case IdToSlug = 'id=>slug';
    case IdToParent = 'id=>parent';

    public function isKeyedById(): bool
    {
        return in_array($this, [self::IdToName, self::IdToSlug, self::IdToParent], true);
    }
}
