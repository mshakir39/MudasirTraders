const CODE_PATTERN = /[A-Z0-9]+(?:[-_/][A-Z0-9]+)*/g;
const FRAGMENT_PATTERN = /^[A-Z0-9]+$/;
const MIN_CODE_LENGTH = 3;
const MAX_CODE_LENGTH = 64;
const MAX_SUGGESTIONS = 30;
const MAX_FRAGMENT_WINDOW = 3;

const LABEL_WORDS = new Set([
  'BATTERY',
  'CARD',
  'CODE',
  'GUARANTEE',
  'ID',
  'MODEL',
  'NO',
  'NUMBER',
  'PRODUCT',
  'SERIAL',
  'SNO',
  'WARRANTEE',
  'WARRANTY',
]);

function isCodeCandidate(code: string): boolean {
  return (
    code.length >= MIN_CODE_LENGTH &&
    code.length <= MAX_CODE_LENGTH &&
    /\d/.test(code)
  );
}

function addCandidate(candidates: Set<string>, code: string) {
  if (isCodeCandidate(code)) candidates.add(code);
}

export function getScannedCodes(lines: { text: string }[]): string[] {
  // These are suggestions, not matches: never guess replacements such as O → 0.
  const candidates = new Set<string>();

  for (const { text } of lines) {
    const upperText = text.toUpperCase();
    const fragments = upperText
      .split(/\s+/)
      .map((part) => part.match(/^[^A-Z0-9]*([A-Z0-9]+)[^A-Z0-9]*$/)?.[1] || '')
      .map((part) => (LABEL_WORDS.has(part) ? '' : part));

    for (let start = 0; start < fragments.length; start += 1) {
      for (
        let size = 2;
        size <= MAX_FRAGMENT_WINDOW && start + size <= fragments.length;
        size += 1
      ) {
        const group = fragments.slice(start, start + size);
        if (
          group.some((part) => !FRAGMENT_PATTERN.test(part)) ||
          !group.some((part) => /[A-Z]/.test(part)) ||
          !group.some((part) => /\d/.test(part))
        ) {
          continue;
        }

        // Check common ways OCR can split the same code: no separator, spaces,
        // or the separators already supported by the warranty lookup.
        for (const separator of ['', ' ', '-', '_', '/']) {
          addCandidate(candidates, group.join(separator));
        }
      }
    }

    for (const code of upperText.match(CODE_PATTERN) || []) {
      addCandidate(candidates, code);
    }

    if (candidates.size >= MAX_SUGGESTIONS) break;
  }

  return Array.from(candidates).slice(0, MAX_SUGGESTIONS);
}
