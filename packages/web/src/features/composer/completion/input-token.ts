export interface InputToken {
  kind: "command" | "file";
  query: string;
  leading?: boolean;
  argumentFor?: string;
  start: number;
  end: number;
}

export function inputToken(value: string, start: number, end: number): InputToken | undefined {
  if (start !== end) return;
  const before = value.slice(0, start);
  const after = value.slice(start);
  const command = /(?:^|\s)\/([^\s/]*)$/u.exec(before);
  if (command) {
    return {
      kind: "command",
      query: command[1],
      leading: !before.slice(0, command.index).trim(),
      start: command.index + command[0].indexOf("/"),
      end: start + (after.match(/^[^\s/]*/u)?.[0].length ?? 0),
    };
  }
  const quoted = /(?:^|\s)@"((?:[^"\\]|\\.)*)$/u.exec(before);
  const plain = /(?:^|\s)@([^\s"@]*)$/u.exec(before);
  const match = quoted ?? plain;
  if (!match) return;
  const query = quoted ? match[1].replace(/\\(["\\])/gu, "$1") : match[1];
  if (query.length > 256) return;
  const suffix = quoted ? /^(?:[^"\\]|\\.)*"/u : /^[^\s"@]*/u;
  return {
    kind: "file",
    query,
    start: match.index + match[0].indexOf("@"),
    end: start + (after.match(suffix)?.[0].length ?? 0),
  };
}

export function parseSlashCommand(text: string) {
  const match = /^\/([^\s/]+)(?:\s+([\s\S]*))?$/u.exec(text.trim());
  return match ? { name: match[1].toLowerCase(), args: match[2] ?? "" } : undefined;
}
