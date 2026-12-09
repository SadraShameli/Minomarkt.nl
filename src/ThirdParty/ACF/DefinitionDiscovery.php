<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF;

use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\Base\BaseFields;
use App\ThirdParty\ACF\Base\BaseMenu;
use App\ThirdParty\ACF\Base\BaseOptions;
use App\ThirdParty\ACF\Base\BasePostType;
use App\ThirdParty\ACF\Base\BaseTaxonomy;

final readonly class DefinitionDiscovery
{
    private const string IDENTIFIER_PATTERN = '/\A[A-Za-z_\x80-\xff][A-Za-z0-9_\x80-\xff]*\z/D';

    public function __construct(private string $root)
    {
    }

    /**
     * @return list<class-string<BaseBlock|BaseFields|BaseMenu|BaseOptions|BasePostType|BaseTaxonomy>>
     */
    public function classesFor(DefinitionFamily $family): array
    {
        $directory = $family->directory($this->root);
        if (!is_dir($directory)) {
            return [];
        }

        $files = new \RecursiveCallbackFilterIterator(
            new \RecursiveDirectoryIterator($directory, \FilesystemIterator::SKIP_DOTS),
            static function (\SplFileInfo $file): bool {
                if ($file->isDir()) {
                    return self::isIdentifier($file->getFilename());
                }

                return $file->isFile() && $file->getExtension() === 'php' && self::isIdentifier($file->getBasename('.php'));
            },
        );
        $classes = [];

        foreach (new \RecursiveIteratorIterator($files) as $file) {
            if (!$file instanceof \SplFileInfo) {
                continue;
            }

            $relativePath = substr($file->getPathname(), strlen($directory) + 1, -strlen('.php'));
            $className = $family->namespacePrefix() . str_replace(DIRECTORY_SEPARATOR, '\\', $relativePath);
            if (class_exists($className) && is_subclass_of($className, $family->baseClass())) {
                $classes[] = $className;
            }
        }

        return $classes;
    }

    private static function isIdentifier(string $value): bool
    {
        return preg_match(self::IDENTIFIER_PATTERN, $value) === 1;
    }
}
