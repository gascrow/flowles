const CONFIG_ERROR = 'Konfigurasi FLOWLESS_SOP_REDACTIONS tidak valid.';

export function createSopRedactor(config = process.env.FLOWLESS_SOP_REDACTIONS) {
  const unchanged = (value: string) => value;
  if (!config?.trim()) return { text: unchanged, filename: unchanged };

  let parsed: unknown;
  try {
    parsed = JSON.parse(config);
  } catch {
    throw new Error(CONFIG_ERROR);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error(CONFIG_ERROR);

  const entries = Object.entries(parsed).map(([name, alias]) => {
    if (!name.trim() || typeof alias !== 'string' || !alias.trim() || /[/\\\x00-\x1f\x7f]/.test(alias)) {
      throw new Error(CONFIG_ERROR);
    }
    return { name: name.trim().normalize(), alias: alias.trim().normalize() };
  });
  if (!entries.length) return { text: unchanged, filename: unchanged };

  // shortcut: matches configured names only, add a local entity detector if unknown names must be discovered.
  entries.sort((first, second) => second.name.length - first.name.length);
  const pattern = (separator: string) => {
    const names = entries.map(({ name }) =>
      '(' + name.split(/\s+/).map((part) => part.replace(/[.*+?^$\{\}()|[\]\\]/g, '\\$&')).join(separator) + ')'
    );
    return new RegExp('(?<![\\p{L}\\p{N}\\p{M}])(?:' + names.join('|') + ')(?![\\p{L}\\p{N}\\p{M}])', 'giu');
  };
  const textPattern = pattern('\\s+');
  const filenamePattern = pattern('[\\s_-]+');
  if (entries.some(({ alias }) => alias.search(filenamePattern) !== -1)) throw new Error(CONFIG_ERROR);

  const replace = (value: string, matches: RegExp) =>
    value.normalize().replace(matches, (...args: unknown[]) => {
      const matched = args.slice(1, 1 + entries.length).findIndex((group) => group !== undefined);
      return entries[matched].alias;
    });

  return {
    text: (value: string) => replace(value, textPattern),
    filename: (value: string) => {
      const extension = /\.[^.]+$/.exec(value);
      return extension
        ? replace(value.slice(0, extension.index), filenamePattern) + extension[0]
        : replace(value, filenamePattern);
    },
  };
}
