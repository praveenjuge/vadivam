// Highlighted snippets repeat a few inline color styles hundreds of times.
// Packing lists each style once and leaves its index in the HTML, which keeps
// the snippet templates embedded in every page small.
interface Packed {
  colors: string[];
  value: unknown;
}

const mapStrings = (value: unknown, change: (text: string) => string) =>
  JSON.parse(JSON.stringify(value), (_, item) => (typeof item === "string" ? change(item) : item));

export function packStyles(value: unknown): Packed {
  const indexes = new Map<string, number>();
  const packed = mapStrings(value, (html) =>
    html.replace(/ style="([^"]*)"/g, (_, style: string) => {
      if (!indexes.has(style)) indexes.set(style, indexes.size);
      return ` style="${indexes.get(style)}"`;
    }),
  );
  return { colors: [...indexes.keys()], value: packed };
}

export function unpackStyles<T>({ colors, value }: Packed): T {
  return mapStrings(value, (html) => html.replace(/ style="(\d+)"/g, (_, index: string) => ` style="${colors[Number(index)]}"`));
}
