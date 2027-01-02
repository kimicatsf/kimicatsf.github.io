// Seafoam edition 2.0, Identity/Iconography/Ink. Preserve the drawings'
// 32-unit grid. Their visible labels supply the accessible names.
export const ink = {
  race: '<path d="M4 28L7 6 C14 2 20 12 28 6 L26 21 C18 26 14 17 5 21" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M7 6 Q10 4 14 6L13 13Q9 12 6 13Z M14 13L20.5 15L19.5 21.8L13 20Z M21 8Q25 8 28 6L27 14Q24 16 20 15Z" fill="currentColor"/>',
  garage:
    '<path d="M3 26V22L6 15Q7 11 11 9 Q10 3 14 5L17 7H20Q21 2 25 6L27 10Q33 18 24 26L3 27Z M6 14L14 15Q18 18 14 20H4 M19 14Q22 13 23 15Q25 16 26 14Q25 20 22 19Q20 18 18 21" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>',
  paws: '<path d="M5 3Q6.5 11 3 19Q1 24 5 26Q9 31 13 25 Q14 21 13 15Q14 7 13 3 M22 3Q19 12 18.5 20Q18 26 22 26Q28 28 29 22Q26 17 29.7 3 M7 20Q5 23 6 26 M23 20L23 25 M6 7Q9 5 13 6 M21 8Q24 7 28 10 M5.5 15.5L9 14.4M20 14L24 15.7" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="9.3" cy="10.6" r="1.55" fill="currentColor"/>',
  ball: '<path d="M3 14Q2 10 7 8Q8 3 14 4Q18 1 22 6Q28 6 28 14Q31 19 26 23Q23 29 17 28Q11 31 8 26Q2 24 4 19Q2 17 3 14Z M7 10L10 14L11 9L17 13L23 10L21 16L25 19L19 20L16 25L13 19L7 18L10 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>',
  eye: '<path d="M3 12.5C3 1 20 1.5 26 10C33.2 20 22.5 33 11.5 26.5Q3 22 3 12.5Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path fill-rule="evenodd" d="M10 13.8C10 1.3 25 1.9 25 14C25 25.9 10 25.7 10 13.8Z M15 8.7a2.1 2.1 0 1 0 0 4.2a2.1 2.1 0 1 0 0 -4.2Z" fill="currentColor"/>',
};

// The bundled compact mark reads down to 144 CSS pixels. At very
// small widths the supplied wordmark needs only 80. The two files
// have different proportions. Both use their own intrinsic ratio.
export const signature = `<picture>
  <source media="(max-width: 359px)" srcset="assets/kimi-wordmark-dark.svg" width="620" height="206">
  <img src="assets/kimi-compact-dark.svg" width="1060" height="250" alt="Kimi">
</picture>`;

// Two views of one master, clipped either side of the space between
// the paws. An active button can move the forelegs independently.
const paws = '<img src="assets/kimi-paws.svg" width="500" height="300" alt="">';
export const cuffs = `<span class="forelegs" aria-hidden="true">${paws}${paws}</span>`;
