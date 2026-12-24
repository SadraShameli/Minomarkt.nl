<?php

declare(strict_types=1);

namespace App\Development;

final readonly class LoadTargets
{
    private const string SITEMAP = '/sitemap.xml';

    private const string LOOPBACK = '127.0.0.1';

    private const int MAX_SITEMAPS = 50;

    private const int TIMEOUT_SECONDS = 60;

    public function __construct(private int $port)
    {
    }

    /**
     * @return non-empty-list<string>
     */
    public function urls(): array
    {
        $pages = [];
        $sitemaps = [DevelopmentSite::url() . self::SITEMAP];
        for ($index = 0; $index < count($sitemaps); $index++) {
            if ($index >= self::MAX_SITEMAPS) {
                throw new LoadTargetsFailed('too many sitemaps');
            }
            $document = \Dom\XMLDocument::createFromString($this->read($sitemaps[$index]));
            $isIndex = $document->documentElement?->localName === 'sitemapindex';
            foreach ($document->getElementsByTagNameNS('*', 'loc') as $location) {
                if ($location->namespaceURI !== $document->documentElement?->namespaceURI) {
                    continue;
                }
                $url = self::local(trim($location->textContent ?? ''));
                if ($isIndex) {
                    $sitemaps[] = $url;
                } else {
                    $pages[] = $url;
                }
            }
        }

        $pages = array_values(array_unique($pages));
        if ($pages === []) {
            throw new LoadTargetsFailed('the sitemap has no pages');
        }

        return $pages;
    }

    private static function local(string $url): string
    {
        if (parse_url($url, PHP_URL_SCHEME) !== 'https' || parse_url($url, PHP_URL_HOST) !== DevelopmentSite::HOST) {
            throw new LoadTargetsFailed(sprintf('%s is not on %s', $url, DevelopmentSite::HOST));
        }

        return $url;
    }

    private function read(string $url): string
    {
        $request = curl_init(self::local($url));
        if ($request === false) {
            throw new LoadTargetsFailed('cURL is not available');
        }
        curl_setopt_array($request, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FAILONERROR => true,
            CURLOPT_TIMEOUT => self::TIMEOUT_SECONDS,
            CURLOPT_SSL_VERIFYPEER => false,
            CURLOPT_CONNECT_TO => [sprintf('%s:443:%s:%d', DevelopmentSite::HOST, self::LOOPBACK, $this->port)],
        ]);
        $body = curl_exec($request);
        if (!is_string($body)) {
            throw new LoadTargetsFailed(sprintf('%s: %s', $url, curl_error($request)));
        }

        return $body;
    }
}
