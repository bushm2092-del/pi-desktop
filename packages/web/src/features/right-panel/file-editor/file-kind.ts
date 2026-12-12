export function isMarkdownFile(name: string) {
  return /\.(?:md|markdown|mdown|mkd|mkdn)$/iu.test(name);
}
