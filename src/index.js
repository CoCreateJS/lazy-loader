import observer from "@cocreate/observer";

function listen(name, selector, definition) {
	const addedNodesObserverName = name + "LazyloadAddedNodesObserver";
	const attributesObserverName = name + "LazyloadAttributesObserver";
	function observerCallback() {
		definition.load().catch(error => console.error("error lazy loading chunk: ", error));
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

function isDefinition(component) {
	return typeof component?.callback === "function" &&
		typeof component?.load === "function";
}

export async function lazyLoad(name, selector, callback) {
	window.CoCreate ??= {};
	if (window.CoCreate[name] !== undefined) return window.CoCreate[name];

	let pending;
	const definition = {
		callback,
		load() {
			if (pending) return pending;
			if (window.CoCreate[name] !== definition)
				return Promise.resolve(window.CoCreate[name]);

			pending = Promise.resolve()
				.then(() => {
					if (window.CoCreate[name] !== definition) return window.CoCreate[name];
					return dependency(name, Promise.resolve().then(() => definition.callback()));
				})
				.finally(() => { pending = undefined; });
			return pending;
		}
	};
	window.CoCreate[name] = definition;

	if (selector) {
		if (document.querySelector(selector)) return definition.load();
		listen(name, selector, definition);
	}
}

function cleanup(name) {
	observer.uninit(name + "LazyloadAddedNodesObserver");
	observer.uninit(name + "LazyloadAttributesObserver");
}

export function load(name) {
	const component = window.CoCreate?.[name];
	return isDefinition(component) ? component.load() : component;
}

export async function dependency(name, promise) {
	window.CoCreate ??= {};
	const existing = window.CoCreate[name];
	const component = await promise;
	const current = window.CoCreate[name];
	const definition = isDefinition(existing) ? existing :
		isDefinition(current) ? current : undefined;
	if (current === undefined || current === definition)
		window.CoCreate[name] = component.default ?? component;

	if (definition) {
		delete definition.callback;
		cleanup(name);
		dispatchComponentLoaded(name);
	} else if (existing === undefined && current === undefined) {
		dispatchComponentLoaded(name);
	}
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
