<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF;

use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\Base\BaseFields;
use App\ThirdParty\ACF\Base\BaseMenu;
use App\ThirdParty\ACF\Base\BaseOptions;
use App\ThirdParty\ACF\Base\BasePostType;
use App\ThirdParty\ACF\Base\BaseTaxonomy;

enum DefinitionFamily: string
{
    case Blocks = 'Blocks';
    case Fields = 'Fields';
    case Menu = 'Menu';
    case Options = 'Options';
    case PostTypes = 'PostTypes';
    case Taxonomies = 'Taxonomies';

    /**
     * @return class-string<BaseBlock|BaseFields|BaseMenu|BaseOptions|BasePostType|BaseTaxonomy>
     */
    public function baseClass(): string
    {
        return match ($this) {
            self::Blocks => BaseBlock::class,
            self::Fields => BaseFields::class,
            self::Menu => BaseMenu::class,
            self::Options => BaseOptions::class,
            self::PostTypes => BasePostType::class,
            self::Taxonomies => BaseTaxonomy::class,
        };
    }

    public function directory(string $root): string
    {
        return rtrim($root, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . $this->value;
    }

    public function namespacePrefix(): string
    {
        return __NAMESPACE__ . '\\' . $this->value . '\\';
    }
}
