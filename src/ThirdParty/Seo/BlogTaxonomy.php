<?php

declare(strict_types=1);

namespace App\ThirdParty\Seo;

enum BlogTaxonomy: string
{
    case Category = 'category';
    case Tag = 'post_tag';
    case Format = 'post_format';
}
