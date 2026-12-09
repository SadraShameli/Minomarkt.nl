<?php

declare(strict_types=1);

namespace App\ThirdParty\Facet;

enum KnowledgeBaseFacet: string
{
    case Search = 'kb_search';
    case Category = 'kb_category';
    case Count = 'kb_count';

    public const string TEMPLATE = 'knowledge_base';

    public function urlVar(): string
    {
        return FacetUrlVar::for($this->value);
    }
}
