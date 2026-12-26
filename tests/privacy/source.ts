/**
 * Source text with its comments blanked, so a check that looks for a service
 * can't be satisfied by a sentence about it (#84). Strings are kept whole, so
 * the "//" of a URL in one is not a comment; nor is one after ":", "\" or "(",
 * which is a URL in markup, a regular expression or CSS `url(//…)`.
 */
export const maskComments = (source: string) =>
  source.replace(
    /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(?<![:\\(])\/\/[^\n]*/g,
    (_, string?: string) => string ?? " ",
  );

/** Every other site named by an address in the text, once each, sorted. */
export const externalHosts = (source: string) =>
  [
    ...new Set(
      [...source.matchAll(/(?<=["'`(=\s]|https?:)\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)/gi)].map((m) =>
        m[1].toLowerCase(),
      ),
    ),
  ].sort();
