const PROFILE_SEARCH_LENGTH = 1_000_000
const DISPLAY_P3 = /Display P3|D\0i\0s\0p\0l\0a\0y\0 \0P\x003|colrnclx\0\x0c/

export function findColorSpace(bytes: Uint8Array): PredefinedColorSpace {
  const start = new TextDecoder('latin1').decode(bytes.subarray(0, PROFILE_SEARCH_LENGTH))
  return DISPLAY_P3.test(start) ? 'display-p3' : 'srgb'
}
