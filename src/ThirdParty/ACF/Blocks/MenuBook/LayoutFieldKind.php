<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

enum LayoutFieldKind
{
    case Categories;
    case Products;
    case Text;
    case Toggle;
    case Image;
}
