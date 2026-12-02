/** The language of the interface. It is kept here, outside React, so that text can be translated at the point where it becomes an element; the provider sets it on every render. */
export type Language = "en" | "ne";
let language: Language = "en";
export const setLanguage = (l: Language): void => { language = l; };
export const getLanguage = (): Language => language;
