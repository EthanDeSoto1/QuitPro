declare module 'libheif-js/libheif-wasm/libheif-bundle.mjs' {
  type PixelTarget = { data: Uint8ClampedArray; width: number; height: number }

  export type HeifImage = {
    get_width(): number
    get_height(): number
    is_primary(): boolean
    display(target: PixelTarget, onDone: (result: PixelTarget | null) => void): void
  }

  export default function loadReader(): {
    HeifDecoder: new () => { decode(bytes: Uint8Array): HeifImage[] }
  }
}
