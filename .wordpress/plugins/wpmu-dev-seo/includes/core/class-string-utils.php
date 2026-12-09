<?php
/**
 * String manipulation and plain-text analysis
 *
 * @package SmartCrawl
 */

namespace SmartCrawl;

/**
 * String manipulation class
 */
class String_Utils {

	/**
	 * Converts string to uppercase version
	 *
	 * @param string $str String to process.
	 *
	 * @return string Uppercased string
	 */
	public static function uppercase( $str = '' ) {
		if ( empty( $str ) ) {
			return '';
		}

		return function_exists( 'mb_strtoupper' )
			? mb_strtoupper( $str )
			: strtoupper( $str );
	}

	/**
	 * Unicode-safe substr() port.
	 * Works just like substr(), except that it handles Unicode strings better.
	 *
	 * @param string $str    String to extract from.
	 * @param int    $start  Where to start substring extraction (optional).
	 * @param int    $length Substring length (optional).
	 *
	 * @return string Extracted substring
	 */
	public static function substr( $str, $start = 0, $length = null ) {
		if ( empty( $str ) ) {
			return '';
		}

		return function_exists( 'mb_substr' )
			? mb_substr( $str, $start, $length )
			: substr( $str, $start, $length );
	}

	/**
	 * Counts letters in a string
	 *
	 * @param string $str String to count.
	 *
	 * @return int Letter count
	 */
	public static function len( $str = '' ) {
		if ( empty( $str ) ) {
			return 0;
		}

		return function_exists( 'mb_strlen' )
			? mb_strlen( $str )
			: strlen( $str );
	}

	/**
	 * Splits a string by a regular expression pattern.
	 *
	 * @param string $pattern The pattern to search for, as a string.
	 * @param string $string The input string.
	 * @param int    $limit If specified, then only substrings up to limit are returned.
	 *
	 * @return array The array of strings.
	 */
	public static function split( $pattern, $string, $limit = - 1 ) {
		return function_exists( 'mb_split' )
			? mb_split( $pattern, $string, $limit )
			: preg_split( $pattern, $string, $limit );
	}

	/**
	 * Finds the position of the first occurrence of a substring in a string.
	 *
	 * @param string $haystack The string to search in.
	 * @param string $needle The substring to search for.
	 * @param int    $offset The search offset. If it is not specified, 0 is used.
	 *
	 * @return int|false The position of where the needle exists relative to the beginning of the haystack string (independent of offset). Also note that string positions start at 0, and not 1.
	 */
	public static function pos( $haystack, $needle, $offset = 0 ) {
		return function_exists( 'mb_strpos' )
			? mb_strpos( $haystack, $needle, $offset )
			: strpos( $haystack, $needle, $offset );
	}

	/**
	 * Extracts sentences from text
	 *
	 * @param string $text                 Text to process.
	 * @param bool   $preserve_punctuation Whether to preserve sentence delimiters (defaults to no).
	 *
	 * @return array List of recognized sentences
	 */
	public static function sentences( $text, $preserve_punctuation = false ) {
		if ( empty( $text ) ) {
			return array();
		}
		$raw       = preg_split( '/([?.!]+)/', $text, -1, PREG_SPLIT_DELIM_CAPTURE | PREG_SPLIT_NO_EMPTY );
		$len       = count( $raw );
		$sentences = array();

		for ( $i = 1; $i <= $len; $i += 2 ) {
			$current = $i - 1;
			$snt     = isset( $raw[ $current ] ) ? $raw[ $current ] : false;
			if ( ! $snt ) {
				continue;
			}

			$snt = preg_replace( '/(^\s+|\s+$)/', '', $snt );
			if ( $preserve_punctuation ) {
				$snt .= $raw[ $i ];
			}

			$sentences[] = $snt;
		}

		return $sentences;
	}

	/**
	 * Extracts words from text
	 *
	 * @param string $text Text to process.
	 * @param array $stopwords Optional list of stopwords to filter out.
	 *
	 * @return array Recognized normalized words
	 */
	public static function words( $text = '', array $stopwords = [] ) {
		if ( empty( $text ) ) {
			return [];
		}
		$text = join( ' ', self::paragraphs( $text ) );
		$text = self::normalize_content( $text, $stopwords );

		return array_filter( explode( ' ', $text ) );
	}

	/**
	 * Counts the number of words in a string.
	 *
	 * @param string $text The string to count words in.
	 *
	 * @return int The number of words in the string.
	 */
	public static function word_count( $text = '' ) {
		return count( self::words( $text ) );
	}

	/**
	 * Extracts paragrapsh from text
	 *
	 * @param string $text Text to process.
	 *
	 * @return array List of recognized paragraphs
	 */
	public static function paragraphs( $text = '' ) {
		if ( empty( $text ) ) {
			return array();
		}
		$paragraphs = array();

		$raw = preg_split( '/\n/', self::normalize_newlines( $text ), -1, PREG_SPLIT_NO_EMPTY );
		foreach ( $raw as $para ) {
			$para = preg_replace( '/(^\s+|\s+$)/', '', $para );
			if ( ! preg_match( '/[[:punct:]]$/', $para ) ) {
				$para .= '.';
			}
			$paragraphs[] = $para;
		}

		return $paragraphs;
	}

	/**
	 * Normalizes newlines in text
	 *
	 * @param string $str Text to process.
	 *
	 * @return string Normalized text
	 */
	public static function normalize_newlines( $str ) {
		return preg_replace( '/(\r\n|\r|\n)/', "\n", $str );
	}

	/**
	 * Converts string to lowercase version
	 *
	 * @param string $str String to process.
	 *
	 * @return string Lowercased string
	 */
	public static function lowercase( $str = '' ) {
		if ( empty( $str ) ) {
			return '';
		}

		return function_exists( 'mb_strtolower' )
			? mb_strtolower( $str )
			: strtolower( $str );
	}

	/**
	 * Checks if a string starts with a given substring.
	 *
	 * @param string $haystack The string to search in.
	 * @param string $needle The substring to search for.
	 *
	 * @return bool True if haystack starts with needle, false otherwise.
	 */
	public static function starts_with( $haystack, $needle ) {
		if ( '' === $needle ) {
			return true;
		}

		return 0 === self::pos( $haystack, $needle );
	}

	/**
	 * Checks if a string ends with a given substring.
	 *
	 * @param string $haystack The string to search in.
	 * @param string $needle The substring to search for.
	 *
	 * @return bool True if haystack ends with needle, false otherwise.
	 */
	public static function ends_with( $haystack, $needle ) {
		$length = self::len( $needle );
		if ( 0 === $length ) {
			return true;
		}

		return ( self::substr( $haystack, - $length ) === $needle );
	}


	/**
	 * Clean and normalize content.
	 *
	 * @param string $markup    HTML or raw text input.
	 * @param array  $stopwords List of stopwords to filter out
	 *
	 * @return string Normalized plain text.
	 */
	public static function normalize_content( string $markup, array $stopwords = array() ): string {
		$text = function_exists( 'mb_strtolower' )
			? mb_strtolower( $markup, 'UTF-8' )
			: strtolower( $markup );

		// Remove unwanted punctuation.
		$text = preg_replace( '/[&’\'"`!?@#\*\^~=<>\[\]\{\}]/u', '', $text );

		$text = preg_replace_callback(
			'/(\S+)/u',
			function ( $matches ) use ( $stopwords ) {
				$word = $matches[1];

				if ( preg_match( '/[\-_\.,\/\\\\:;\+]/', $word ) ) {
					$parts = preg_split( '/[\-_\.,\/\\\\:;\+]+/', $word );

					if ( array_intersect( $parts, $stopwords ) ) {
						return $word;
					}

					return implode( ' ', $parts );
				}

				return $word;
			},
			$text
		);

		$text = preg_replace( '/\s+/u', ' ', $text );

		return trim( $text );
	}

	/**
	 * Normalizes punctuation only (lowercase, strip/split on punctuation).
	 *
	 * @param string $markup HTML or raw text input.
	 *
	 * @return string Normalized plain text with all words preserved.
	 */
	public static function normalize_punctuation_only( string $markup ): string {
		return self::normalize_content( $markup );
	}

	/**
	 * Normalizes content and removes stop words.
	 *
	 * @param string $content   Text to process.
	 * @param array  $stopwords List of stopwords to remove.
	 *
	 * @return string Normalized text with stop words removed.
	 */
	public static function normalize_content_without_stopwords( string $content, array $stopwords = array() ): string {
		$normalized = self::normalize_content( $content );
		$words      = array_filter( explode( ' ', $normalized ) );
		$filtered   = array_filter( $words, function ( $word ) use ( $stopwords ) {
			return '' !== $word && ! in_array( $word, $stopwords, true );
		} );

		return implode( ' ', $filtered );
	}

	/**
	 * Whether the content contains the keyphrase with a loose match (ignoring stop words and punctuation).
	 *
	 * @param string $content   Text to search in.
	 * @param string $keyphrase Keyphrase to find.
	 * @param array  $stopwords List of stopwords.
	 *
	 * @return bool True if keyphrase is present (loose match).
	 */
	public static function has_keyphrase_loose( string $content, string $keyphrase, array $stopwords = array() ): bool {
		$content_normalized   = self::normalize_content_without_stopwords( $content, $stopwords );
		$keyphrase_normalized = self::normalize_content_without_stopwords( $keyphrase, $stopwords );

		if ( '' === $keyphrase_normalized ) {
			return true;
		}

		return false !== self::pos( $content_normalized, $keyphrase_normalized );
	}
}