<?php

declare(strict_types=1);

namespace App\ThirdParty\Facet;

final class FacetConfigLoader
{
    /** @var array<string, mixed>|null */
    private ?array $cache = null;

    public function __construct(private readonly string $configPath)
    {
    }

    /**
     * @param array<int|string, mixed> $facets
     * @return array<int|string, mixed>
     */
    public function appendFacets(array $facets): array
    {
        $data = $this->read();
        if ($data === null || !isset($data['facets']) || !is_array($data['facets'])) {
            return $facets;
        }

        foreach ($data['facets'] as $single) {
            $facets[] = $single;
        }

        return $facets;
    }

    /**
     * @param array<int|string, mixed> $templates
     * @return array<int|string, mixed>
     */
    public function appendTemplates(array $templates): array
    {
        $data = $this->read();
        if ($data === null || !isset($data['templates']) || !is_array($data['templates'])) {
            return $templates;
        }

        foreach ($data['templates'] as $template) {
            $templates[] = $template;
        }

        return $templates;
    }

    /**
     * @return array<string, mixed>|null
     */
    private function read(): ?array
    {
        if ($this->cache !== null) {
            return $this->cache;
        }

        $contents = file_get_contents($this->configPath);
        if ($contents === false || $contents === '') {
            return null;
        }

        $decoded = json_decode($contents, true);
        if (json_last_error() !== JSON_ERROR_NONE || !is_array($decoded)) {
            return null;
        }

        return $this->cache = $decoded;
    }
}
