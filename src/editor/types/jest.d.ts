// Jest and React Native Testing Library, as supported by preview/testRunner.js

interface JestMatchers<R = void> {
  not: JestMatchers<R>;
  /** Waits for a promise, then checks what it resolved to. */
  resolves: JestMatchers<Promise<void>>;
  /** Waits for a promise to fail, then checks the error. */
  rejects: JestMatchers<Promise<void>>;
  /** Same value or same object (===). For matching contents use toEqual. */
  toBe(expected: any): R;
  /** Same contents, compared deeply. */
  toEqual(expected: any): R; toStrictEqual(expected: any): R; toMatchObject(expected: any): R;
  toBeTruthy(): R; toBeFalsy(): R; toBeNull(): R; toBeUndefined(): R; toBeDefined(): R; toBeNaN(): R;
  toBeGreaterThan(n: number | bigint): R; toBeGreaterThanOrEqual(n: number | bigint): R; toBeLessThan(n: number | bigint): R; toBeLessThanOrEqual(n: number | bigint): R;
  /** For decimals: 0.1 + 0.2 is close to 0.3. */
  toBeCloseTo(n: number, digits?: number): R;
  toMatch(text: string | RegExp): R; toContain(item: any): R; toContainEqual(item: any): R; toHaveLength(n: number): R;
  toHaveProperty(path: string | string[], value?: any): R; toBeInstanceOf(type: any): R;
  /** Wrap the call: expect(() => fn()).toThrow() */
  toThrow(error?: string | RegExp | Error | (new (...args: any[]) => Error)): R; toThrowError(error?: any): R;
  toHaveBeenCalled(): R; toHaveBeenCalledTimes(n: number): R; toHaveBeenCalledWith(...args: any[]): R; toHaveBeenLastCalledWith(...args: any[]): R; toHaveBeenNthCalledWith(n: number, ...args: any[]): R;
  toHaveReturned(): R; toHaveReturnedTimes(n: number): R; toHaveReturnedWith(value: any): R; toHaveLastReturnedWith(value: any): R;
  /** The element is rendered. */
  toBeOnTheScreen(): R; toBeVisible(): R; toBeDisabled(): R; toBeEnabled(): R;
  toHaveTextContent(text: string | RegExp): R; toHaveDisplayValue(value: string | RegExp): R; toHaveProp(name: string, value?: any): R; toHaveStyle(style: any): R;
}
interface JestExpect {
  <T = any>(actual: T): JestMatchers;
  anything(): any; any(type: any): any; arrayContaining(items: any[]): any; objectContaining(object: object): any; stringContaining(text: string): any; stringMatching(text: string | RegExp): any; closeTo(n: number, digits?: number): any;
  not: { arrayContaining(items: any[]): any; objectContaining(object: object): any; stringContaining(text: string): any; stringMatching(text: string | RegExp): any };
  /** Fails unless exactly this many expects run. */
  assertions(count: number): void; hasAssertions(): void; extend(matchers: Record<string, (...args: any[]) => any>): void;
}
type JestDone = (error?: any) => void;
type JestTestFn = (done: JestDone) => void | Promise<any>;
type JestEach = (table: readonly any[] | TemplateStringsArray, ...values: any[]) => (name: string, fn: (...args: any[]) => any, timeout?: number) => void;
interface JestIt { (name: string, fn?: JestTestFn, timeout?: number): void; only: JestIt; skip: JestIt; /** A test you plan to write. */ todo(name: string): void; /** Runs the test once per row. */ each: JestEach }
interface JestDescribe { (name: string, fn: () => void): void; only: JestDescribe; skip: JestDescribe; each: JestEach }
type JestHook = (fn: JestTestFn, timeout?: number) => void;

interface JestMock<T extends (...args: any[]) => any = (...args: any[]) => any> {
  (...args: Parameters<T>): ReturnType<T>;
  mock: { calls: Parameters<T>[]; results: { type: "return" | "throw" | "incomplete"; value: any }[]; instances: any[]; lastCall?: Parameters<T> };
  mockReturnValue(value: any): this; mockReturnValueOnce(value: any): this;
  /** Returns a promise resolving to the value. */
  mockResolvedValue(value: any): this; mockResolvedValueOnce(value: any): this;
  mockRejectedValue(error: any): this; mockRejectedValueOnce(error: any): this;
  mockImplementation(fn: (...args: any[]) => any): this; mockImplementationOnce(fn: (...args: any[]) => any): this;
  mockClear(): this; mockReset(): this; mockRestore(): void; mockName(name: string): this;
}
interface JestObject {
  /** A function that records its calls. */
  fn(implementation?: (...args: any[]) => any): JestMock<any>;
  /** Records calls to object.method, and can replace it. */
  spyOn(object: any, method: string, accessType?: "get" | "set"): JestMock<any>;
  /** Replaces a module for this test file. */
  mock(module: string, factory?: () => any): JestObject; unmock(module: string): JestObject;
  requireActual<T = any>(module: string): T; requireMock<T = any>(module: string): T; mocked<T>(value: T): any; isMockFunction(value: any): boolean;
  clearAllMocks(): JestObject; resetAllMocks(): JestObject; restoreAllMocks(): JestObject; resetModules(): JestObject;
  /** Take control of timers, then move time with advanceTimersByTime. */
  useFakeTimers(config?: { now?: number | Date }): JestObject; useRealTimers(): JestObject;
  /** Wrap in act() when it changes the screen: act(() => jest.advanceTimersByTime(1000)) */
  advanceTimersByTime(ms: number): void; advanceTimersByTimeAsync(ms: number): Promise<void>; advanceTimersToNextTimer(steps?: number): void;
  runAllTimers(): void; runAllTimersAsync(): Promise<void>; runOnlyPendingTimers(): void; runOnlyPendingTimersAsync(): Promise<void>;
  clearAllTimers(): void; getTimerCount(): number; setSystemTime(time: number | Date): JestObject; now(): number; setTimeout(ms: number): JestObject;
}

declare var global: any;
declare const jest: JestObject;
declare const expect: JestExpect;
/** Groups tests. */
declare const describe: JestDescribe;
/** One test. */
declare const it: JestIt;
declare const test: JestIt;
declare const beforeAll: JestHook, beforeEach: JestHook, afterEach: JestHook, afterAll: JestHook;
declare const xit: JestIt, xtest: JestIt, fit: JestIt, xdescribe: JestDescribe, fdescribe: JestDescribe;

declare module "@jest/globals" {
  const j: JestObject, e: JestExpect, d: JestDescribe, i: JestIt, h: JestHook;
  export { j as jest, e as expect, d as describe, i as it, i as test, h as beforeAll, h as beforeEach, h as afterEach, h as afterAll };
}

declare module "@testing-library/react-native" {
  import type * as React from "react";
  /** A rendered element. `props` are its React Native props. */
  export type TestElement = HTMLElement & { props: any };
  type TextMatch = string | RegExp;
  type Options = { exact?: boolean; name?: TextMatch };
  type Get = (match: TextMatch, options?: Options) => TestElement;
  type GetAll = (match: TextMatch, options?: Options) => TestElement[];
  type Query = (match: TextMatch, options?: Options) => TestElement | null;
  type Find = (match: TextMatch, options?: Options, waitFor?: { timeout?: number }) => Promise<TestElement>;
  /** get: fails if missing. query: null if missing. find: waits for it to appear. */
  export interface Queries {
    getByText: Get; getAllByText: GetAll; queryByText: Query; queryAllByText: GetAll; findByText: Find;
    getByPlaceholderText: Get; getAllByPlaceholderText: GetAll; queryByPlaceholderText: Query; findByPlaceholderText: Find;
    /** Finds by accessibilityLabel. */
    getByLabelText: Get; getAllByLabelText: GetAll; queryByLabelText: Query; findByLabelText: Find;
    getByTestId: Get; getAllByTestId: GetAll; queryByTestId: Query; queryAllByTestId: GetAll; findByTestId: Find;
    getByDisplayValue: Get; queryByDisplayValue: Query; findByDisplayValue: Find;
    /** Finds by accessibilityRole, e.g. getByRole("button", { name: "Save" }). */
    getByRole: Get; getAllByRole: GetAll; queryByRole: Query; findByRole: Find;
  }
  type Wrapper = { wrapper?: React.ComponentType<any> };
  /** Renders a component for testing. Unmounted automatically after each test. */
  export function render(element: React.ReactElement, options?: Wrapper): Queries & { rerender(element: React.ReactElement): void; unmount(): void; debug(): void; root: TestElement };
  /** Queries for whatever is rendered now. screen.debug() prints it to the Console tab. */
  export const screen: Queries & { debug(): void; unmount(): void; root: TestElement };
  /** Calls a handler, e.g. fireEvent(list, "refresh") calls onRefresh. */
  export const fireEvent: { (element: any, event: string, ...args: any[]): any; press(element: any): any; changeText(element: any, text: string): any; scroll(element: any, event: any): any };
  interface User { press(element: any): Promise<void>; longPress(element: any): Promise<void>; type(element: any, text: string): Promise<void>; clear(element: any): Promise<void> }
  export const userEvent: User & { setup(options?: any): User };
  /** Retries until the callback stops failing. */
  export function waitFor<T>(callback: () => T | Promise<T>, options?: { timeout?: number; interval?: number }): Promise<T>;
  export function waitForElementToBeRemoved(callback: () => any, options?: { timeout?: number }): Promise<void>;
  /** Wrap anything that changes state outside fireEvent, such as moving fake timers. */
  export function act<T>(callback: () => T): T extends Promise<any> ? Promise<void> : void;
  export function within(element: any): Queries;
  export function cleanup(): void;
  export function renderHook<R, P>(hook: (props: P) => R, options?: Wrapper & { initialProps?: P }): { result: { current: R }; rerender(props?: P): void; unmount(): void };
}
