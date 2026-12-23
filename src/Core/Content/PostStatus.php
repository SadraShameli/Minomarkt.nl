<?php

declare(strict_types=1);

namespace App\Core\Content;

enum PostStatus: string
{
    case Any = 'any';
    case Draft = 'draft';
    case Future = 'future';
    case Inherit = 'inherit';
    case Pending = 'pending';
    case Private = 'private';
    case Publish = 'publish';
}
