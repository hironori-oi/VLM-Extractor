/**
 * UTF-8 BOM (Byte Order Mark) prefix.
 * Adding this to the beginning of a UTF-8 file helps Excel recognize the encoding.
 */
const UTF8_BOM = '\uFEFF';

/**
 * Add UTF-8 BOM to a string for Excel compatibility.
 */
export function addUtf8Bom(content: string): string {
  return UTF8_BOM + content;
}

/**
 * Encode a string to a Uint8Array with the specified encoding.
 * - "utf-8": Plain UTF-8
 * - "utf-8-bom": UTF-8 with BOM (for Excel compatibility)
 * - "shift-jis": Not supported without iconv-lite; falls back to UTF-8 with BOM
 */
export function encodeString(
  content: string,
  encoding: 'utf-8' | 'utf-8-bom' | 'shift-jis'
): Uint8Array {
  const encoder = new TextEncoder();

  switch (encoding) {
    case 'utf-8':
      return encoder.encode(content);

    case 'utf-8-bom':
      return encoder.encode(addUtf8Bom(content));

    case 'shift-jis':
      // Shift_JIS encoding requires iconv-lite which is not available.
      // Fall back to UTF-8 with BOM for maximum compatibility.
      console.warn(
        '[Export] Shift_JIS encoding not available, falling back to UTF-8 with BOM'
      );
      return encoder.encode(addUtf8Bom(content));

    default:
      return encoder.encode(addUtf8Bom(content));
  }
}
