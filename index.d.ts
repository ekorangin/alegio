/**
 * Alegio.js Type Definitions
 */

export type SignalGetter<T> = () => T;
export type SignalSetter<T> = (newValue: T | ((prev: T) => T)) => void;
export type SignalTuple<T> = [SignalGetter<T>, SignalSetter<T>];

export interface LiveSignalOptions<T> {
  storageKey: string;
  initialValue: T;
  syncStrategy?: 'optimistic-crdt' | 'server-first';
}

export declare function createSignal<T>(initialValue: T): SignalTuple<T>;
export declare function createEffect(fn: () => void): void;
export declare function liveSignal<T>(storageKey: string, initialValue: T): SignalTuple<T>;

export declare function createRouter(routes: Record<string, any>): {
  route: SignalGetter<string>;
  navigate: (path: string) => void;
};

export declare function setOnlineStatus(status: boolean): void;

export declare const telemetry: {
  logs: string[];
  log: (type: string, msg: string) => void;
  onLog: (fn: (entry: string) => void) => void;
};
