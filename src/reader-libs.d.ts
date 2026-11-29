// Libraries of the reader (src/lib/reader/parse.ts) that ship without TypeScript types.

declare module 'mammoth/mammoth.browser.js' {
  export function convertToHtml(input: { arrayBuffer: ArrayBuffer }): Promise<{ value: string }>
}

declare module 'foliate-js/view.js' {
  export function makeBook(file: File): Promise<unknown>
}
