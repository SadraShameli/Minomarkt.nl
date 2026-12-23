<?php

declare(strict_types=1);

namespace App\Core\Content;

enum PostType: string
{
    case Attachment = 'attachment';
    case Bundle = 'mino_bundle';
    case Coupon = 'shop_coupon';
    case KnowledgeBase = 'mino_knowledge_base';
    case Order = 'shop_order';
    case Page = 'page';
    case Post = 'post';
    case Product = 'product';
    case ProductVariation = 'product_variation';
}
