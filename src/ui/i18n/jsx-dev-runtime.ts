/** The development form of `jsx-runtime.ts`. */
import { Fragment, jsxDEV as reactJsxDEV } from "react/jsx-dev-runtime";
import { localise } from "./jsx-runtime";

export { Fragment };
export const jsxDEV = (type: unknown, props: Record<string, unknown>, ...rest: unknown[]) => (reactJsxDEV as (...a: unknown[]) => unknown)(type, localise(type, props), ...rest);
