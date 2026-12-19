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

function register(name, callback, retry = true) {
	window.CoCreate ??= {};
	let pending;
	const definition = {
		callback,
		load() {
			if (pending) return pending;
			if (window.CoCreate[name] !== definition)
				return Promise.resolve(window.CoCreate[name]);

			pending = Promise.resolve()
				.then(callback)
				.then(async module => {
					const initialized = typeof module.init === "function"
						? await module.init() : undefined;
					const current = window.CoCreate[name];
					const component = current !== undefined && current !== definition
						? current : module.default ?? initialized ?? module;
					window.CoCreate[name] = component;
					cleanup(name);
					dispatchComponentLoaded(name);
					return component;
				})
				.catch(error => {
					if (retry) window.CoCreate[name] = definition;
					else delete window.CoCreate[name];
					pending = undefined;
					throw error;
				});
			return pending;
		}
	};
	window.CoCreate[name] = definition;
	return definition;
}

export async function lazyLoad(name, selector, callback) {
	window.CoCreate ??= {};
	if (window.CoCreate[name] !== undefined) return window.CoCreate[name];

	const definition = register(name, callback);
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
	const component = window.CoCreate[name];
	if (component !== undefined) {
		// The supplied import may already be running. Observe its rejection
		// even when an existing registration owns the loading lifecycle.
		Promise.resolve(promise).catch(() => {});
		return isDefinition(component) ? component.load() : component;
	}
	return register(name, () => promise, false).load();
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
