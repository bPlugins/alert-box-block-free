import { useEffect, useState } from 'react';

/*
 * The dashboard's tabs, read from the address: #/welcome, #/pricing … (the addresses the plugin
 * has always used; #pricing without the slash works too). Replaces React Router, which the
 * dashboard used only for this: its current release needs a newer React than WordPress ships.
 */
export const ROUTES = ['welcome', 'blocks', 'pro-features', 'pricing', 'feature-comparison', 'settings', 'our-plugins'];

// Old addresses that open another tab: the Demos tab moved to Blocks in 2.2.1.
const ALIASES = { '': 'welcome', demos: 'blocks' };

export const currentRoute = () => {
	let raw = (window.location.hash || '').replace(/^#\/?/, '');
	try {
		raw = decodeURIComponent(raw);
	} catch (e) {
		raw = '';
	}
	raw = raw.split(/[?#]/)[0].replace(/\/+$/, '');
	const route = Object.prototype.hasOwnProperty.call(ALIASES, raw) ? ALIASES[raw] : raw;
	return ROUTES.includes(route) ? route : 'welcome';
};

export const routeHref = (route) => `#/${route}`;

// The current tab; follows links, the menu, and the browser's Back and Forward buttons.
export const useHashRoute = () => {
	const [route, setRoute] = useState(currentRoute);

	useEffect(() => {
		const sync = () => {
			const next = currentRoute();
			setRoute(next);
			// Show the address in its usual form (#pricing → #/pricing, unknown → #/welcome),
			// without adding a history entry.
			if (window.location.hash !== routeHref(next)) {
				window.history.replaceState(null, '', routeHref(next));
			}
		};
		sync();
		window.addEventListener('hashchange', sync);
		return () => window.removeEventListener('hashchange', sync);
	}, []);

	return route;
};
