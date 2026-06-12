/**
 * Ambient types for `wawoff2` (no bundled declarations). Only the WOFF2 →
 * TTF path the OG build needs (scripts/build-og.ts); `compress` is included
 * for completeness.
 */
declare module 'wawoff2' {
  /** Decompress a WOFF2 buffer to an SFNT (TTF/OTF) byte array. */
  export function decompress(input: Uint8Array | ArrayBuffer): Promise<Uint8Array>;
  /** Compress an SFNT (TTF/OTF) buffer to WOFF2. */
  export function compress(input: Uint8Array | ArrayBuffer): Promise<Uint8Array>;
  const _default: { decompress: typeof decompress; compress: typeof compress };
  export default _default;
}
