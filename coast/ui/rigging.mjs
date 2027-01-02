import { ink } from './vignettes.mjs';
const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const rim =
  'M59 0C84 0 102 7 104 29Q106 56 90 79C82 90 77 93 59 93H46C28 93 22 91 14 79Q-2 56 0 29C2 7 21 0 46 0Z';
const grips = `<path d="${rim}" stroke="#0f0d0d" stroke-width="14"/>
 <path d="${rim}" stroke="url(#suede)" stroke-width="12"/>
 <path d="${rim}" stroke="#453834" stroke-width="7"/>`;
function side() {
  return `<path d="M-8 15q5-14 14-11v44Q-8 46-8 35Z" fill="#67615b" stroke="#201c19" stroke-width="2"/>
 <path d="M8 28Q24 21 34 29L41 48 15 57 8 48Z" fill="#191719" stroke="#e0c292" stroke-width=".84"/>
 <circle cx="19" cy="34" r="4.3" fill="#dc5036" stroke="#090808" stroke-width="2"/>
 <circle cx="25" cy="44" r="3" fill="var(--milk)" stroke="#090808" stroke-width="1.2"/>
 <circle cx="29" cy="30" r="1.3" fill="#b1a79b"/>
 <path d="M23 11 33 11M28 6v10" transform="translate(-29 11)" fill="none" stroke="white" stroke-width="1.1"/>`;
}
export const wheel = `<svg class="input-art wheel-art" viewBox="-24 -27 152 146" fill="none" aria-hidden="true">
 <defs><linearGradient id="suede" x1="0" y1="0" x2="0" y2="1">
 <stop stop-color="#a4947f"/><stop offset=".44" stop-color="#675651"/><stop offset=".84" stop-color="#574a45"/><stop offset="1" stop-color="#746257"/></linearGradient></defs>
 <g class="rotate-wheel">
 ${side()}<g transform="translate(104) scale(-1 1)">${side()}</g>
 <path d="M10 28Q18 33 30 33L34 12H70L74 33 94 28 92 62 74 66 62 96H42L30 66 11 62Z" fill="#19191b" stroke="#74695f" stroke-width="1.2"/>
 <path d="M32 60 47 78V87H57V78L72 60" stroke="#928679" stroke-width="4"/>
 <path d="M15 56 26 65 33 62M89 56 78 65 71 62" stroke="#494344" stroke-width="4"/>
 ${grips}
 <path d="M41 0h22M3 14Q-4 30 2 48M101 14Q108 30 102 48" stroke="#423531" stroke-width="10"/>
 <path d="M52-5V5" stroke="var(--honey)" stroke-width="6.4"/>
 <path d="M-1 22l4 .6M0 42l5 1.2M1.5 47l5 1M105 22l-4 .6M104 42l-5 1.2M102.5 47l-5 1" stroke="var(--foam)" stroke-width="1.6"/>
 <circle cx="52" cy="52" r="19.5" fill="#282225" stroke="#ad9f8e" stroke-width="1.22"/>
 <circle cx="52" cy="52" r="15.8" fill="#151418" stroke="#514947"/>
 <g transform="translate(40 44) scale(.07)" fill="var(--milk)">${ink}</g>
 ${many(6, (i) => `<circle cx="52" cy="34" r="1" fill="#bab8af" transform="rotate(${i * 60} 52 52)"/>`)}
 <path d="M32 19h40v10H32Z" fill="#0b0d0e" stroke="#8d887c" stroke-width=".64"/>
 ${many(10, (i) => `<rect x="${34.6 + 3.61 * i}" y="22" width="2.6" height="3.8" rx=".48" fill="${i < 4 ? 'var(--foam)' : i < 6 ? 'var(--honey)' : '#ed7972'}"/>`)}
 ${many(
   2,
   (i) => `<g transform="${i ? 'translate(104) scale(-1 1)' : ''}">
 <circle cx="18.8" cy="38.4" r="4.4" fill="${i ? 'var(--foam)' : '#df5030'}" stroke="#0b0a0b" stroke-width="2"/>
 <circle cx="28" cy="39.2" r="2.9" fill="var(--milk)" />
 <circle cx="23" cy="51" r="5.6" stroke="#7d7973" fill="#120f0f"/>
 <path d="M21 52l5-3" stroke="var(--honey)" stroke-width="1.85"/></g>`,
 )}
 </g>
</svg>`;
const metal = (id) => `<linearGradient id="alloy-${id}" x1="0" y1="0" x2=".63" y2=".75">
 <stop stop-color="#d7cdbb"/><stop offset=".27" stop-color="#9a9189"/><stop offset=".42" stop-color="#cec5b5"/><stop offset="1" stop-color="#897f77"/></linearGradient>`;
export function pedal(id) {
  const brake = id === 'brake',
    face = brake
      ? 'M-29 15Q-31 9-24 9H24Q31 9 29 15L24 73Q23 80 17 80H-17Q-23 80-24 73Z'
      : 'M-19 2Q-19-3-14-3H14Q19-3 19 2V85Q19 94 12 94H-12Q-19 94-19 85Z';
  const n = brake ? 5 : 3;
  return `<svg class="input-art pedal-art" viewBox="-60 -27 120 146" fill="none" stroke-linejoin="round" aria-hidden="true">
 <defs>${metal(id)}</defs>
 <path d="M-8-18H8V47H-8Z" fill="#443e39" stroke="#8a837b"/>
 <rect x="-16" width="32" y="-22" height="12" fill="#1a1715" rx="4" stroke="#a28f7c"/>
 <path d="M-9-16H9" stroke="#827a71" stroke-width="4" stroke-linecap="round"/>
 <g class="depress">
 <path d="${face}" transform="translate(0 4.7)" fill="#251e1d" stroke="#110e0c" stroke-width="2.1"/>
 <path d="${face}" fill="url(#alloy-${id})" stroke="#eee6d7" stroke-width=".91"/>
 <path d="M${brake ? '-22 16H22' : '-13 5H13'}" stroke="currentColor" stroke-linecap="round" stroke-width="4"/>
 ${many(brake ? 5 : 8, (j) =>
   many(n, (i) => {
     const x = (i - (n - 1) * 0.5) * (brake ? 9.5 - j * 0.293 : 9.44);
     const y = (brake ? 26 : 14) + j * 9.44;
     return `<circle cx="${x}" cy="${y + 0.64}" r="3.12" fill="#e6d7c5"/>
   <circle cx="${x}" cy="${y}" r="3.24" fill="#211f1e" stroke="#51483f" stroke-width=".82"/>`;
   }),
 )}
 <rect x="-10" y="${brake ? 69 : 85}" width="20" height="3.58" rx="1.74" fill="#403932"/>
 </g>
</svg>`;
}
