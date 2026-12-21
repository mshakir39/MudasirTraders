export function getScannedCodes(lines: { text: string }[]): string[] {
  // These are suggestions, not matches: never guess replacements such as O → 0.
  return Array.from(
    new Set(
      lines.flatMap(({ text }) =>
        (
          text.toUpperCase().match(/[A-Z0-9]+(?:[-_/][A-Z0-9]+)*/g) || []
        ).filter(
          (code) => /\d/.test(code) && code.length >= 3 && code.length <= 64
        )
      )
    )
  ).slice(0, 30);
}
