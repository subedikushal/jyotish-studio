/**
 * The JSX runtime of the interface: React's own, with one step before it. When the language is Nepali, the
 * text an HTML element is given (its children, placeholder, title and label for assistive technology) is
 * passed through `translate`. Components are left alone: their text reaches an element sooner or later.
 * The letters inside the charts are left alone too; they follow the "Letters in the charts" setting.
 */
import { Fragment, jsx as reactJsx, jsxs as reactJsxs } from "react/jsx-runtime";
import { getLanguage } from "./lang";
import { localNumber, translate } from "./translate";

type Props = Record<string, unknown>;
const TEXT_ATTRIBUTES = ["placeholder", "title", "aria-label"];
const SKIP = new Set(["text", "tspan", "svg", "script", "style", "textarea", "pre", "code"]);
const one = (child: unknown): unknown => (typeof child === "string" ? translate(child) : typeof child === "number" ? localNumber(child) : child);

export function localise(type: unknown, props: Props): Props {
  if (getLanguage() === "en" || (typeof type !== "string" && type !== Fragment) || SKIP.has(type as string) || props == null) return props;
  let out = props;
  const set = (key: string, value: unknown) => { if (out === props) out = { ...props }; out[key] = value; };
  const children = props.children;
  if (Array.isArray(children)) {
    // A sentence given in pieces with values between them: when a piece of it stays in English, its numbers stay as they are too.
    const english = children.some((c) => typeof c === "string" && /[A-Za-z]{2}/.test(c) && !/[\u0900-\u097f]/.test(c) && translate(c) === c);
    const mapped = children.map((c) => (english && typeof c === "number" ? c : one(c)));
    if (mapped.some((c, i) => c !== children[i])) set("children", mapped);
  } else if (typeof children === "string" || typeof children === "number") set("children", one(children));
  if (typeof type === "string") for (const key of TEXT_ATTRIBUTES) if (typeof props[key] === "string") set(key, translate(props[key] as string));
  return out;
}
export { Fragment };
export const jsx = (type: unknown, props: Props, key?: unknown) => (reactJsx as (...a: unknown[]) => unknown)(type, localise(type, props), key);
export const jsxs = (type: unknown, props: Props, key?: unknown) => (reactJsxs as (...a: unknown[]) => unknown)(type, localise(type, props), key);
