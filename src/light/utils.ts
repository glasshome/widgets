export function hsToCSS(hs: [number, number]): string {
  return `hsl(${hs[0]}, ${hs[1]}%, 50%)`;
}
