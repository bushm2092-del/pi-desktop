export function interruptedText(text: string) {
  return text.replace(/[\uFFFD\uD800-\uDFFF]+$/u, "");
}
