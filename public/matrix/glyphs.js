// A line drawing for each part of the app, in whatever color the text around it has.
export const GLYPHS = {
  ideas: `<path d="M18.500 33c0-5.500-6.500-8-6.500-16a12 12 0 0 1 24 0c0 8-6.500 10.500-6.500 16zM19 37.500h10M21 42h6M22.500 33V22.500l-3.500-4M25.500 33V22.500l3.500-4"/>`,
  habits: `<circle cx="24" cy="24" r="17.500" stroke-dasharray="12.200 3.510" stroke-linecap="butt"/><path d="m17 24.500 5 5 9.500-10.500"/>`,
  priorities: `<path d="m24 6 18 9-18 9-18-9zM7.500 24 24 32.200 40.500 24M7.500 32.500 24 40.700l16.500-8.200"/>`,
  roles: `<circle cx="24" cy="15.500" r="8"/><path d="M8.500 41c0-9 6.500-13 15.500-13s15.500 4 15.500 13"/>`,
  quarterly: `<circle cx="24" cy="24" r="17.500"/><path d="M24 6.500v35M6.500 24h35"/><path class="solid" d="M24 24V6.500A17.500 17.500 0 0 1 41.500 24z"/>`,
  goals: `<path d="M4 41 18 19l7.500 11.500L31 23l13 18zM18 19V5.500M18 6.500h10l-3 3.700 3 3.800H18"/>`,
  mission: `<circle cx="24" cy="24" r="18"/><path d="m32 16-4.500 11.500L16 32l4.500-11.500zM24 6v3M24 39v3M6 24h3M39 24h3"/>`,
  accomplished: `<circle cx="24" cy="31" r="11.500"/><circle cx="24" cy="31" r="6"/><path d="M18.500 20.800 11 6h9l4 8.500L28 6h9l-7.500 14.800"/>`,
  vision: `<circle cx="24" cy="24" r="18"/><path d="M24.0 15.5L41.8 25.8M31.4 19.8L31.4 40.3M31.4 28.2L13.5 38.5M24.0 32.5L6.2 22.2M16.6 28.3L16.6 7.7M16.6 19.8L34.5 9.5"/>`,
  bucket: `<circle cx="24" cy="24" r="18"/><ellipse cx="24" cy="24" rx="8" ry="18"/><path d="M6 24h36M8.700 14.500h30.600M8.700 33.500h30.600"/>`,
  dice: `<rect x="6" y="6" width="36" height="36" rx="9"/><g class="solid"><circle cx="16" cy="16" r="2.800"/><circle cx="32" cy="16" r="2.800"/><circle cx="24" cy="24" r="2.800"/><circle cx="16" cy="32" r="2.800"/><circle cx="32" cy="32" r="2.800"/></g>`,
}
export function glyph(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 48 48')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('class', `glyph g-${name}`)
  svg.innerHTML = GLYPHS[name] // fixed drawings above, never user text
  return svg
}
