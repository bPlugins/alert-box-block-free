/**
 * Webpack loader for the bpl-tools Icon Library data (../bpl-tools/Components/IconLibrary/icons/*.json).
 *
 * wordpress.org: unique, prefixed names. The Bootstrap set puts a generic id on every outer <svg>
 * (id='search', id='list', id='cart' …). The picker grid would print those ids into the editor
 * page, and a picked icon would carry them onto the site. This loader removes the id from the outer
 * <svg> of each icon at build time, unless the icon itself refers to it (url(#…) / href="#…").
 * bpl-tools stays unchanged; only this plugin's built copy of the data is cleaned.
 * (sanitizeIcon in src/utils/sanitize.js does the same for icons that are already saved.)
 */
const OUTER_ID = /^(<svg\b[^>]*?)\s+id=(['"])([^'"]*)\2/;

const clean = (svg) => {
	const m = svg.match(OUTER_ID);
	if (!m || svg.includes(`#${m[3]}`)) {
		return svg;
	}
	return svg.replace(OUTER_ID, '$1');
};

const walk = (value) => {
	if ('string' === typeof value) {
		return value.startsWith('<svg') ? clean(value) : value;
	}
	if (Array.isArray(value)) {
		return value.map(walk);
	}
	if (value && 'object' === typeof value) {
		return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v)]));
	}
	return value;
};

module.exports = function stripIconIdsLoader(source) {
	return JSON.stringify(walk(JSON.parse(source)));
};
