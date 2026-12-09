<?php

declare(strict_types=1);

namespace App\ThirdParty\Algolia;

enum AlgoliaBatchAction: string
{
    case AddObject = 'addObject';
    case UpdateObject = 'updateObject';
    case DeleteObject = 'deleteObject';
}
