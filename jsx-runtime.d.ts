/**
 * Alegio.js JSX Type Declarations
 */

export namespace JSX {
  export interface Element extends HTMLElement {}
  export interface IntrinsicElements {
    [elemName: string]: any;
  }
}

export declare function jsx(tag: any, props: any): HTMLElement;
export declare function jsxs(tag: any, props: any): HTMLElement;
export declare function Fragment(props: { children?: any }): any;
