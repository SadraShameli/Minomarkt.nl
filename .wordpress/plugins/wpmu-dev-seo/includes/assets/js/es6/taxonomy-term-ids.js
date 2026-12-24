function parse_numeric_id_list(value) {
	if (!value) {
		return [];
	}

	const items = Array.isArray(value) ? value : ('' + value).split(',');

	return items
		.map((id) => parseInt(('' + id).trim(), 10))
		.filter((id) => !isNaN(id) && id > 0);
}

function get_input_value(selector) {
	const element = document.querySelector(selector);

	return element ? element.value : '';
}

/**
 * Read selected taxonomy term IDs from the classic editor DOM/autosave data.
 *
 * @param {string} taxonomy
 * @param {object} autosaveData
 * @returns {Array<number|string>}
 */
export function getTaxonomyTermIds(taxonomy, autosaveData = {}) {
	if ('category' === taxonomy) {
		return parse_numeric_id_list(autosaveData.catslist);
	}

	if ('post_tag' === taxonomy) {
		const tags = get_input_value('#tax-input-post_tag');

		return tags
			? tags
					.split(',')
					.map((tag) => tag.trim())
					.filter(Boolean)
			: [];
	}

	const checklist_ids = Array.from(
		document.querySelectorAll(
			`#${taxonomy}checklist input[type="checkbox"]:checked`
		)
	)
		.map((element) => element.value)
		.filter((id) => id && id !== '0' && id !== '-1');

	if (checklist_ids.length) {
		return parse_numeric_id_list(checklist_ids);
	}

	const tag_style_value = get_input_value(`#tax-input-${taxonomy}`);
	if (!tag_style_value) {
		return [];
	}

	const trimmed_terms = tag_style_value
		.split(',')
		.map((term) => term.trim())
		.filter(Boolean);
	const numeric_ids = parse_numeric_id_list(trimmed_terms.join(','));

	return numeric_ids.length ? numeric_ids : trimmed_terms;
}

export default getTaxonomyTermIds;
