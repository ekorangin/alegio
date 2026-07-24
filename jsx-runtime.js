/**
 * Alegio.js JSX Runtime Factory (Zero-VDOM Fine-Grained DOM Compiler)
 */

import { createEffect } from './alegio.js';

export function jsx(tag, props) {
  const { children, ...attributes } = props || {};

  // Component Function Execution
  if (typeof tag === 'function') {
    return tag(props);
  }

  // Create Native DOM Element directly
  const element = document.createElement(tag);

  // Apply Attributes & Event Listeners
  Object.keys(attributes).forEach(key => {
    const value = attributes[key];

    if (key.startsWith('on') && typeof value === 'function') {
      const eventName = key.substring(2).toLowerCase();
      element.addEventListener(eventName, value);
    } else if (typeof value === 'function') {
      // Reactive attribute binding
      createEffect(() => {
        element.setAttribute(key, value());
      });
    } else {
      element.setAttribute(key, value);
    }
  });

  // Append & Bind Children
  appendChildren(element, children);

  return element;
}

export const jsxs = jsx;
export const Fragment = (props) => props.children;

function appendChildren(parent, children) {
  if (children === undefined || children === null) return;

  if (Array.isArray(children)) {
    children.forEach(child => appendChildren(parent, child));
  } else if (typeof children === 'function') {
    // Reactive text node binding
    const textNode = document.createTextNode('');
    createEffect(() => {
      const val = children();
      textNode.textContent = val !== undefined && val !== null ? String(val) : '';
    });
    parent.appendChild(textNode);
  } else if (typeof children === 'object' && children.nodeType) {
    parent.appendChild(children);
  } else {
    parent.appendChild(document.createTextNode(String(children)));
  }
}
