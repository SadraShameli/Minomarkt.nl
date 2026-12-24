<?php

declare(strict_types=1);

namespace App\Pages;

use App\Listing\RequestedParameter;

enum KnowledgeBaseParameter: string
{
    use RequestedParameter;

    case Search = '_kb_search';
    case Topic = '_kb_category';
    case Page = '_paged';
}
