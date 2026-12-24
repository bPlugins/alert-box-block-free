// Plugin-local sanitizers for the alert. They build on bpl-tools (left unchanged) but fit what the
// Alert Box editor can produce.
import { sanitizeURL, SVGSanitizer } from '../../../bpl-tools/utils/common';
import { cssValue } from './cssSafe';

// Formats the message RichText can add: bold, italic, link, inline code, strikethrough, highlight
// and text colour (mark), subscript, superscript, keyboard, inline image, language (bdo), footnotes.
const ALLOWED_TAGS = ['b', 'strong', 'i', 'em', 'u', 'span', 'a', 'br', 'code', 's', 'del', 'sub', 'sup', 'kbd', 'mark', 'small', 'bdo', 'img'];

// Removed together with their content. Any other tag is unwrapped: the tag goes, its text stays.
const REMOVED_TAGS = ['script', 'style', 'iframe', 'frame', 'frameset', 'object', 'embed', 'template', 'noscript', 'form', 'input', 'textarea', 'select', 'option', 'button', 'svg', 'math', 'link', 'meta', 'base', 'title', 'head'];

const ALLOWED_ATTRS = ['href', 'target', 'rel', 'class', 'style', 'src', 'alt', 'width', 'height', 'dir', 'lang', 'data-fn'];

// Inline styles the message keeps: the ones the editor's formats write (text colour and highlight
// write color/background-color, an inline image writes width) plus plain text styling. Everything
// else is dropped: position, inset, z-index, transform, display, background-image and the like
// could lay a link over the whole page or load an outside address.
const ALLOWED_STYLES = [
	'color', 'background-color',
	'font-weight', 'font-style', 'font-size', 'font-family', 'font-variant',
	'text-decoration-line', 'text-decoration-color', 'text-decoration-style', 'text-decoration-thickness',
	'letter-spacing', 'line-height', 'vertical-align', 'white-space'
];
const IMG_STYLES = ['width', 'height', 'max-width'];

// Rebuilds a style attribute from the allowed properties only. The browser parses it (shorthands
// such as background: red or font: … are split into their parts), and every value must pass the
// same check as the block's own CSS (no url(), no ; or braces).
const cleanStyle = (node, tag) => {
	const allowed = 'img' === tag ? [...ALLOWED_STYLES, ...IMG_STYLES] : ALLOWED_STYLES;
	const kept = [];
	for (let i = 0; i < node.style.length; i++) {
		const prop = node.style[i];
		if (!allowed.includes(prop)) {
			continue;
		}
		const value = cssValue(node.style.getPropertyValue(prop));
		if ('string' === typeof value && value && !/^(initial|inherit|unset|revert)$/i.test(value)) {
			kept.push(`${prop}: ${value}`);
		}
	}
	if (kept.length) {
		node.setAttribute('style', kept.join('; '));
	} else {
		node.removeAttribute('style');
	}
};

/**
 * Message HTML for dangerouslySetInnerHTML.
 *
 * Before 2.2.2 the message went through bpl-tools sanitizeHTML, which allows only
 * b/strong/i/em/span/a/br and deletes every other element with its text, so inline code,
 * strikethrough, highlight, sub/superscript and inline images showed in the editor but vanished
 * on the live site. This keeps those formats and unwraps anything else instead of deleting words.
 * Event handlers, scripts and javascript: URLs are still removed. The input is parsed in an inert
 * DOMParser document, so nothing in it runs or loads while it is cleaned.
 */
export const sanitizeMessage = (input) => {
	const doc = new DOMParser().parseFromString(String(input ?? ''), 'text/html');

	doc.body.querySelectorAll('*').forEach((node) => {
		if (!node.isConnected) {
			return; // inside an element removed above
		}

		const tag = node.tagName.toLowerCase();

		if (REMOVED_TAGS.includes(tag)) {
			node.remove();
			return;
		}

		if (!ALLOWED_TAGS.includes(tag)) {
			node.replaceWith(...node.childNodes);
			return;
		}

		[...node.attributes].forEach((attr) => {
			const name = attr.name.toLowerCase();

			if (!ALLOWED_ATTRS.includes(name)) {
				node.removeAttribute(attr.name);
				return;
			}

			if ('style' === name) {
				cleanStyle(node, tag);
				return;
			}

			if ('href' === name || 'src' === name) {
				const url = sanitizeURL(attr.value, 'src' === name ? ['http:', 'https:'] : undefined);
				if (url) {
					node.setAttribute(name, url);
				} else {
					node.removeAttribute(attr.name);
				}
			}
		});

		if ('img' === tag && !node.getAttribute('src')) {
			node.remove();
			return;
		}

		// A new tab must not get a handle on this page (window.opener).
		if ('_blank' === node.getAttribute('target')) {
			const rel = new Set((node.getAttribute('rel') || '').split(/\s+/).filter(Boolean));
			rel.add('noopener');
			rel.add('noreferrer');
			node.setAttribute('rel', [...rel].join(' '));
		}
	});

	return doc.body.innerHTML;
};

// The bpl-tools SVG sanitizer, without <style> elements: CSS inside an icon is not scoped to the
// icon and would style the whole page. The bundled icon sets don't use <style>.
const iconSanitizer = new SVGSanitizer({
	allowedTags: new SVGSanitizer().defaultOptions.allowedTags.filter((tag) => 'style' !== tag)
});

// Inline styles an icon keeps: paint only. The bpl-tools sanitizer keeps any style attribute and
// any transform, so a saved icon could be laid over the whole page (position: fixed; inset: 0 …)
// or scaled up with a transform on the outer <svg>, and overflow="visible" would let a huge shape
// draw outside the icon box (the alert's stylesheets also clip it: overflow: hidden). The bundled icon sets use no style attribute and
// no transform on the outer <svg>, so they look the same; the size comes from the alert's settings.
const ICON_STYLES = [
	'fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap',
	'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset', 'opacity', 'color',
	'stop-color', 'stop-opacity', 'clip-rule', 'vector-effect', 'shape-rendering', 'paint-order'
];
// The bpl-tools sanitizer reads the icon as XML and checks elements only, then the icon is printed
// as HTML. Comments, CDATA sections and processing instructions are read differently by the two
// parsers: "<!-->" or "<?x >" ends early in HTML, so text hidden in them (<img onerror=…>) became a
// live element. They are removed here, on the XML side, before the icon is ever read as HTML (CDATA
// text is kept as plain, escaped text). One exception: a comment with no < or > in it, such as the
// licence line Font Awesome puts in its icons ("<!--! Font Awesome Free … License … -->", the
// attribution its CC BY licence asks for). Without a < it cannot form an element however a parser
// ends it, so it is kept and saved alerts print exactly as before.
const SVG_NS = 'http://www.w3.org/2000/svg';
const stripMarkupNodes = (svg) => {
	if (!svg || 'string' !== typeof svg || 'undefined' === typeof DOMParser) {
		return svg;
	}
	const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
	if (!doc.documentElement || doc.getElementsByTagName('parsererror').length) {
		return '';
	}
	// 4 = CDATA section, 7 = processing instruction, 8 = comment.
	const walker = doc.createTreeWalker(doc, 0x8 | 0x40 | 0x80);
	const found = [];
	while (walker.nextNode()) {
		const node = walker.currentNode;
		if (8 === node.nodeType && /^[^<>]*$/.test(node.data)) {
			continue;
		}
		found.push(node);
	}
	found.forEach((node) => (4 === node.nodeType ? node.replaceWith(doc.createTextNode(node.data)) : node.remove()));
	return new XMLSerializer().serializeToString(doc.documentElement);
};

const cleanIcon = (svg) => {
	if (!svg || 'string' !== typeof svg || 'undefined' === typeof DOMParser) {
		return svg;
	}
	const doc = new DOMParser().parseFromString(`<!DOCTYPE html><body>${svg}</body>`, 'text/html');
	// Second line of defence: once read as HTML, the icon may only hold SVG elements (no <img>,
	// <iframe> … that a parser difference could create) and no event-handler attributes.
	doc.body.querySelectorAll('*').forEach((node) => {
		if (!node.isConnected) {
			return;
		}
		if (SVG_NS !== node.namespaceURI) {
			node.remove();
			return;
		}
		[...node.attributes].forEach((attr) => {
			if (/^on/i.test(attr.name)) {
				node.removeAttribute(attr.name);
			}
		});
	});
	if (!doc.body.querySelector(':scope > svg')) {
		return '';
	}
	doc.body.querySelectorAll('[style]').forEach((node) => {
		const kept = node.getAttribute('style').split(';').map((decl) => {
			const at = decl.indexOf(':');
			if (at < 1) {
				return null;
			}
			const prop = decl.slice(0, at).trim().toLowerCase();
			const value = cssValue(decl.slice(at + 1).trim());
			return ICON_STYLES.includes(prop) && 'string' === typeof value && value && !/^(initial|inherit|unset|revert)$/i.test(value) ? `${prop}: ${value}` : null;
		}).filter(Boolean);
		if (kept.length) {
			node.setAttribute('style', kept.join('; '));
		} else {
			node.removeAttribute('style');
		}
	});
	doc.body.querySelectorAll(':scope > svg').forEach((node) => node.removeAttribute('transform'));
	doc.body.querySelectorAll('[overflow]').forEach((node) => node.removeAttribute('overflow'));
	// Bootstrap Icons put a generic id on the outer <svg> (id='search', 'list' …). Two alerts with the
	// same icon would repeat it, and it could clash with ids on the page; drop it unless the icon itself
	// refers to it (url(#…) / href="#…"). Saved alerts are not changed, only what is printed.
	doc.body.querySelectorAll(':scope > svg[id]').forEach((node) => {
		if (!node.innerHTML.includes(`#${node.getAttribute('id')}`)) {
			node.removeAttribute('id');
		}
	});
	return doc.body.innerHTML;
};

export const sanitizeIcon = (svg) => cleanIcon(stripMarkupNodes(iconSanitizer.sanitize(svg)));
