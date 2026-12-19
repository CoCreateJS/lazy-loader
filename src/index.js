import observer from "@cocreate/observer";

const registrations = new Map();

function listen(name, selector) {
	const addedNodesObserverName = name + "LazyloadAddedNodesObserver";
	const attributesObserverName = name + "LazyloadAttributesObserver";
	function observerCallback() {
		load(name).catch(error => console.error("error lazy loading chunk: ", error));
	}

	observer.init({
		name: addedNodesObserverName,
		types: ["addedNodes"],
		selector,
		callback: observerCallback
	});

	let selectorAttributes = [];
	let attributes = selector.split(",");
	for (let attribute of attributes) {
		let attr = attribute.trim();
		if (attr.startsWith("[")) {
			let pos = attr.indexOf("*");
			if (pos == -1) pos = attr.indexOf("=");
			if (pos !== -1) {
				attr = attr.slice(1, pos);
			} else {
				attr = attr.slice(1, -1);
			}
			selectorAttributes.push(attr);
		}
	}
	if (selectorAttributes.length > 0)
		observer.init({
			name: attributesObserverName,
			types: ["attributes"],
			attributeFilter: selectorAttributes,
			selector,
			callback: observerCallback
		});
}

export async function lazyLoad(name, selector, callback) {
	if (!window.CoCreate) window.CoCreate = {};
	if (window.CoCreate[name] !== undefined) return window.CoCreate[name];
	if (!registrations.has(name)) {
		registrations.set(name, { callback, pending: undefined });
		if (selector && !document.querySelector(selector)) listen(name, selector);
	}
	if (selector && document.querySelector(selector)) return load(name);
}

function cleanup(name) {
	observer.uninit(name + "LazyloadAddedNodesObserver");
	observer.uninit(name + "LazyloadAttributesObserver");
	registrations.delete(name);
}

export function load(name) {
	const registration = registrations.get(name);
	if (registration?.pending) return registration.pending;
	if (window.CoCreate?.[name] !== undefined) {
		if (registration) cleanup(name);
		return window.CoCreate[name];
	}
	if (!registration) return;
	registration.pending = Promise.resolve()
		.then(() => dependency(name, registration.callback()))
		.then(component => {
			cleanup(name);
			return component;
		})
		.finally(() => { registration.pending = undefined; });
	return registration.pending;
}

export async function dependency(name, promise) {
	if (!window.CoCreate) window.CoCreate = {};
	const existing = window.CoCreate[name];
	const component = await promise;
	if (window.CoCreate[name] === undefined)
		window.CoCreate[name] = component.default ?? component;
	if (existing === undefined) dispatchComponentLoaded(name);
	return window.CoCreate[name];
}

function dispatchComponentLoaded(name) {
	document.dispatchEvent(
		new CustomEvent(name + "Loaded", {
			detail: { name }
		})
	);
}

/**
 * A simple lazy-loader component in vanilla javascript. Easily configured using HTML5 data-attributes and/or JavaScript API.
 *
 * @module lazy-loader
 * @environment client
 */
