// ag-psd's types name Node's Buffer, which the browser build never uses.
declare global {
  type Buffer = Uint8Array;
}
export {};
