// Four back walls by the last hairpin. Read from the road, right to left.
// Kimi sees his feather, springs, brings it home and settles into his cave.
import { readFileSync } from 'node:fs';
import { group } from './vector.mjs';
const original = (mark) =>
  readFileSync(new URL('../../assets/kimi-' + mark + '.svg', import.meta.url), 'utf8').match(
    /<path [^>]+\/>/g,
  );
const face = original('primary-color').slice(0, 24).join('');
const profile = original('profile-lockup-color').slice(6).join('');
const milk = '#fff6e5',
  sable = '#32241b',
  cocoa = '#785337',
  fawn = '#c59a6f',
  tea = '#e7be8b',
  butter = '#fadeb2';
const ear = '#efa2af',
  honey = '#f0b650',
  mint = '#a5cfbd';
const field = '#234946',
  shadow = '#19343c',
  foam = '#69b09f',
  grey = '#4d7071',
  rust = '#ad5038';
const path = (colour, d, edge = 'none', w = 8) =>
  `<path d="${d}" fill="${colour}" stroke="${edge}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const draw = (ink, w, d) => path('none', d, ink, w);
const spot = (x, y, w, h, c, angle = 0) =>
  `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" transform="rotate(${angle} ${x} ${y})" fill="${c}"/>`;
const disc = (x, y, r, c) => spot(x, y, r, r, c);
const line = (x, y, angle, w, art) => group(x, y, art, `rotate(${angle}) scale(${w})`);
const pair = (f) => [-1, 1].map((s) => group(0, 0, f(s), 'scale(' + s + ' 1)')).join('');
const handful = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const pin = (x, y, r, c) =>
  line(x, y, 0, r, path(c, 'M0 -1Q.17 -.16 .77 0Q.11 .163 0 1Q-.16 .128 -.77 0Q-.165 -.181 0 -1Z'));

// Full face retains the original wide eye geometry, freckles and nose.
// The outer ear edges are curved and thickly outlined on the side
// that is in shade. The milk ruff runs up the open bridge.
export function front() {
  const earShape =
    path(butter, 'M100 -127 Q155 -238 238 -287 Q262 -302 269 -269 Q294 -135 223 -38Z', sable, 11) +
    path(ear, 'M143 -150Q203 -251 247 -259 Q270 -149 215 -82Z') +
    path(cocoa, 'M246 -275 Q236 -255 195 -223 Q237 -272 246 -275Z') +
    path(milk, 'M201 -140L236 -172 229 -146 248 -154 232 -115 214 -98Z');
  const contour =
    'M0 -190 C111 -194 200 -160 234 -78 Q253 -29 253 4 Q266 45 243 83 Q195 135 99 152 Q63 164 46 166 Q0 189 -51 166 C-100 153 -205 138 -242 81 Q-266 44 -251 0 C-250 -92 -192 -193 0 -190Z';
  const crest =
    path(tea, 'M-201 -92 C-141 -226 132 -219 202 -98 Q105 -147 0 -49 Q-112 -145 -201 -92Z') +
    path(cocoa, 'M-24 -185Q-7 -158 -8 -96Q-37 -130 -45 -185ZM20 -187Q4 -128 11 -92 Q26 -125 41 -184Z') +
    pair((s) =>
      path(
        cocoa,
        s < 0
          ? 'M45 -146 Q55 -169 85 -177 Q54 -151 68 -116 Q66 -133 45 -146Z M91 -142 Q113 -154 144 -146 Q121 -140 116 -119Z'
          : 'M53 -143 Q50 -166 90 -174Q54 -156 74 -122 Q58 -129 53 -143Z M93 -141Q110 -159 135 -156 Q118 -149 112 -121Z',
      ),
    );
  const cheek =
    path(cocoa, 'M233 -81 Q235 -27 193 -10 Q221 0 252 -42Z') +
    path(sable, 'M255 -11 Q233 6 203 15 Q231 19 249 12Z M253 26 Q221 35 208 30 Q227 52 254 51Z') +
    path(cocoa, 'M242 64 Q217 55 195 61 Q220 74 224 90Z');
  return (
    pair(() => earShape) +
    path(butter, contour, sable, 11) +
    path(
      milk,
      'M-181 78 Q-215 41 -202 -29C-199 -125 -69 -112 0 -49 C80 -101 170 -146 205 -34 C221 47 195 100 126 122 Q70 157 23 168 Q-5 175 -41 162 Q-89 145 -120 133Z',
    ) +
    crest +
    pair(() => cheek) +
    group(-187.5, -92.3, face)
  );
}

// Left-facing profile from the same lockup as the Formula helmet.
// Keep the two tapering stripes and their meeting point intact.
export function side() {
  const back =
    path(butter, 'M-49 -79 Q-60 -123 -49 -229 Q-44 -252 -15 -231 Q54 -184 68 -107 Z', sable, 9) +
    path(ear, 'M-21 -109Q-47 -157 -34 -223Q12 -180 23 -146Z');
  const near =
    path(butter, 'M-5 -76 C10 -126 81 -209 142 -240Q170 -261 168 -230 Q158 -131 121 -78L119 -33', sable, 11) +
    path(ear, 'M20 -70 Q37 -124 146 -221 Q136 -124 92 -64Z') +
    path(milk, 'M89 -46 Q121 -116 117 -155L97 -129L96 -156L64 -118L43 -91Z');
  return (
    back +
    path(
      butter,
      'M-94 -48 Q-64 -135 34 -115 Q105 -104 150 -51 Q186 -12 184 43Q155 126 78 155 Q7 171 -83 124 Q-148 148 -153 75 L-178 42Z',
    ) +
    path(
      milk,
      'M-177 40 Q-119 3 -104 -25 Q-88 -100 -44 -97 Q19 -90 14 3 Q-16 49 -47 54 Q22 53 29 115 Q-13 134 -61 112 Q-130 152 -153 83Z',
    ) +
    draw(sable, 10, 'M-84 -65 Q-56 -117 8 -117 M114 -87 Q169 -53 181 2 M164 78Q132 136 80 150') +
    near +
    group(-860, -110, profile) +
    path(
      cocoa,
      'M-74 -66 Q-69 -91 -38 -107 Q-48 -75 -74 -66Z M-37 -74 Q-11 -80 4 -111 Q-26 -105 -37 -74Z M101 5 Q141 -11 166 -49 Q161 -7 138 8Z',
    )
  );
}

// The ends of both legs tuck behind the cheeks. Keep their asymmetric
// spotting, lengths, toe spacing and weight of the outside patch.
const paws = readFileSync(new URL('../../assets/kimi-paws.svg', import.meta.url), 'utf8')
  .split('</desc>')[1]
  .split('</svg>')[0];

export function feather() {
  // The bright green tuft and two spotted quills on Kimi's own wand.
  const barb = (c, stem, bend = false) =>
    path(
      c,
      bend
        ? 'M0 0 C-40 105 -22 160 -42 195 Q-33 190 -31 182 Q-41 215 -65 238 Q-19 229 -8 185 Q-3 193 -6 195 Q31 140 0 0Z'
        : 'M0 0 C-32 89 -13 149 -1 166 L0 154 Q9 203 41 225 Q51 170 28 121 L37 129 Q23 48 0 0Z',
      sable,
      4,
    ) + draw(stem, 2.5, bend ? 'M0 0Q6 154 -46 221' : 'M0 0 Q6 131 36 212');
  const plume =
    barb(sable, tea, true) +
    handful(
      7,
      (i) =>
        disc(-9 - i * i * 0.66, 58 + 22 * i, 3.4 + i * 0.35, milk) +
        disc(6 - i * i * 0.56, 65 + 22 * i, 3.1 + i * 0.3, milk),
    );
  return (
    line(0, 0, -26, 0.89, barb('#4e8d69', mint)) +
    line(1, 0, 7, 1, plume) +
    line(-3, 0, -7, 0.8, plume) +
    line(2, 0, -13, 0.74, barb('#b0d249', milk)) +
    path(
      '#d5e86c',
      'M-2 -1 C-22 38 -47 65 -27 117 L-16 95 L-12 149 Q21 120 14 58 L38 87 Q38 40 5 -1Z',
      sable,
      4,
    ) +
    draw('#628e42', 4, 'M4 4Q-9 57 -11 119 M-25 71 Q-2 15 11 18') +
    path('#bd4032', 'M-11 -29 Q-5 -34 13 -27 L11 7 Q2 11 -10 6Z', sable, 6) +
    draw(ear, 4, 'M-6 -21L-5 -5')
  );
}

// The banding follows the volume of the tail, coming to a dark point.
function curl(id, d, cuts, tip, gleam, w = 67) {
  return (
    draw(sable, w + 18, d) +
    draw(tea, w, d) +
    `<mask id="${id}">${draw('white', w + 1, d)}</mask><g mask="url(#${id})">${path(cocoa, cuts)}</g>` +
    draw(sable, w + 16, tip) +
    draw(tea, 6, gleam)
  );
}
const rosette = (x, y, a, r = 1) =>
  line(
    x,
    y,
    a,
    r,
    path(
      cocoa,
      'M-33 6Q-49 -2 -31 -10 Q-24 -25 0 -21 Q18 -27 30 -14 Q38 -15 36 -3 Q46 7 25 11 Q14 24 -5 19 Q-27 25 -33 6Z',
    ) +
      path(fawn, 'M-22 0Q-11 -15 5 -11 Q8 -5 23 -7 Q33 7 14 9 Q3 14 -2 9 Q-18 15 -22 0Z') +
      path(sable, 'M-36 4Q-28 19 -14 15 Q1 12 2 19 Q-28 28 -36 4Z M23 -14Q30 -3 36 -3Q40 -19 23 -14Z'),
  );
const coin = (x, y, a, r = 1) =>
  line(x, y, a, r, path(cocoa, 'M-25 0Q-22 -14 -6 -13 Q17 -14 23 1 Q14 12 5 9Q-9 17 -25 0Z'));
const stars = (rgb, positions) =>
  positions.map(([x, y, r = 7]) => (r > 10 ? pin(x, y, r, rgb) : disc(x, y, r, rgb))).join('');

export function scout() {
  const tail = curl(
    'loop',
    'M681 472 C714 247 669 133 520 138 C408 141 425 240 482 231',
    'M676 299Q717 260 747 280L751 324Q720 310 679 345Z M715 188Q665 197 652 231L630 205Q651 162 690 156Z M609 191Q609 140 618 113L575 104Q553 133 565 177Z',
    'M520 138C408 141 425 240 482 231',
    'M478 171Q455 194 465 206',
    64,
  );
  const crouch =
    tail +
    path(
      tea,
      'M256 528C242 403 417 343 562 304 C657 273 810 335 829 475 Q852 617 732 670 L397 647Q248 650 256 528Z',
      sable,
      12,
    ) +
    rosette(788, 441, 71, 0.8) +
    rosette(802, 511, -66, 0.65) +
    rosette(732, 373, 35, 0.74) +
    coin(724, 321, 22, 0.76) +
    coin(766, 556, 60, 0.89) +
    coin(764, 389, -10, 0.6);
  const play =
    path('none', 'M132 365C157 448 197 525 149 631', milk, 7) +
    draw(sable, 7, 'M128 214C109 266 119 316 132 365') +
    line(144, 644, 6, 0.935, feather());
  return (
    crest(field, grey, '#306561') +
    stars(honey, [
      [189, 438, 24],
      [808, 278, 29],
      [349, 202, 22],
      [793, 207],
      [249, 223],
      [224, 256],
      [301, 259],
      [870, 414, 19],
      [894, 556],
      [927, 496],
    ]) +
    spot(482, 819, 252, 46, shadow) +
    crouch +
    path(butter, 'M274 472 Q311 681 396 708 Q488 736 609 671Q718 623 701 474Z', sable, 8) +
    group(199, 554, paws, 'rotate(-1 250 0) scale(1.113)') +
    line(487, 506, -5, 1.03, front()) +
    play +
    leaves()
  );
}

function poppy(colour = rust) {
  return (
    path(colour, 'M-10 -103Q16 -141 46 -115 L62 -91 Q55 -42 3 -13Z') +
    path('#ee7a33', 'M-8 -2Q-69 -28 -77 -114Q-46 -131 -10 -113Q17 -94 24 -51L0 -2Z') +
    path(honey, 'M0 0Q-28 -21 -35 -94Q-12 -112 20 -89 Q46 -111 76 -92 Q76 -51 32 -13Z') +
    path('#eb7422', 'M2 0 Q-17 -47 0 -43 Q10 -52 12 -63Q30 -43 2 0Z') +
    draw(butter, 5, 'M-21 -83Q-21 -60 -14 -48M-65 -107L-60 -87') +
    path(foam, 'M0 16Q-17 9 -20 -14Q-1 -9 21 -15Q13 6 0 16Z')
  );
}
export function sprig() {
  const leaf = (x, y, a, r, c) =>
    line(
      x,
      y,
      a,
      r,
      path(c, 'M0 0Q-15 -11 -24 -44L-20 -39Q-23 -72 0 -103 Q16 -72 19 -47Q21 -13 0 0Z') +
        draw(field, 3, 'M0 -64L0 -5'),
    );
  return (
    draw(foam, 8, 'M-4 18Q18 -69 -97 -240 M4 -30Q-9 -122 95 -157M-3 -4Q-33 -83 -150 -64') +
    line(-97, -240, -24, 0.87, poppy()) +
    line(94, -157, 51, 0.61, poppy()) +
    leaf(-122, -69, -72, 0.62, mint) +
    leaf(3, -56, -44, 0.84, foam) +
    leaf(-41, -81, -94, 0.86, mint) +
    leaf(-35, -135, 1, 0.79, foam) +
    leaf(20, -99, 24, 0.89, mint) +
    leaf(6, -34, 72, 0.87, mint) +
    leaf(-78, -70, -67, 0.66, foam)
  );
}

function crest(c, under, tide) {
  return (
    disc(500, 500, 434, c) +
    path(under, 'M90 643Q216 539 502 681 Q771 783 924 574 Q815 959 470 933 Q192 914 90 643Z') +
    path(tide, 'M172 733 Q323 676 514 766 Q689 828 867 735 Q706 987 393 921Q234 875 172 733Z') +
    draw(
      c,
      8,
      'M64 458 A438 438 0 0 1 214 155 M815 173 A451 451 0 0 1 922 326 M853 789 A463 463 0 0 1 397 944',
    )
  );
}
function leaves() {
  return (
    line(827, 828, 28, 0.619, sprig()) +
    line(863, 863, -61, 0.518, sprig()) +
    stars(milk, [
      [858, 562, 7],
      [894, 515, 8],
      [891, 538, 4],
      [694, 909],
      [744, 828, 15],
      [223, 760, 11],
      [396, 893, 9],
      [445, 891, 21],
    ])
  );
}

function launch() {
  // Far arm stretches above the toy. The near one curls around it.
  const reach =
    path(
      tea,
      'M411 402 C279 383 214 320 184 234 Q169 227 160 204 Q145 181 163 164 Q169 149 189 148 Q212 134 227 153 Q247 159 255 195 Q307 244 402 265Z',
      sable,
      10,
    ) +
    path(milk, 'M185 229 Q157 209 157 188Q157 167 170 166Q174 148 191 153Q217 140 224 159Q237 159 244 196Z') +
    draw(sable, 7, 'M165 163Q180 165 195 187M191 150Q205 151 217 171M224 156L234 164') +
    path(cocoa, 'M211 272Q214 241 253 224Q217 255 223 291Z M250 308Q240 265 289 237Q262 269 262 317Z');
  const tail = curl(
    'leap',
    'M755 568 C922 656 969 286 838 171 C748 75 684 145 753 202',
    'M845 489Q855 533 909 562L887 583Q823 550 827 519Z M871 442Q910 445 956 464L957 428Q910 417 871 399Z M858 351Q899 352 963 303L956 277Q895 308 855 309Z M810 247Q842 232 872 185L844 141Q825 196 785 221Z M765 212L819 99L773 87L735 181Z',
    'M720 157Q724 177 753 202',
    'M703 165Q703 184 724 207',
    62,
  );
  const stride =
    path(
      tea,
      'M533 601 Q476 715 529 788 Q539 799 652 884 Q707 938 744 887 Q770 856 744 820 Q676 755 636 727 Q684 717 716 658Z',
      sable,
      11,
    ) +
    path(butter, 'M634 856 Q698 804 725 817 Q773 850 732 889Q697 921 653 876Z') +
    draw(sable, 6, 'M734 894Q750 867 727 854 M690 901Q715 888 703 867') +
    path(
      cocoa,
      'M608 846Q619 791 677 770L656 753Q595 777 589 832Z M565 811Q559 761 611 738 L625 748Q580 776 582 823Z',
    ) +
    coin(539, 745, -49, 0.76);
  const body =
    path(
      tea,
      'M362 492 Q433 478 551 336 C655 339 793 440 821 587 Q843 676 892 735 Q962 804 953 841 Q949 876 921 881 Q916 916 877 908 Q847 921 823 900 Q784 876 805 847 L810 834 Q769 807 689 772 Q650 754 619 681 C545 610 388 624 362 492Z',
      sable,
      12,
    ) +
    path(
      butter,
      'M396 469 Q467 552 594 518 Q569 597 662 667 L805 806Q755 793 689 762 Q650 747 623 674 C537 597 389 618 365 494Z',
    ) +
    path(
      milk,
      'M801 813Q876 773 920 789 Q953 824 948 845 Q941 880 915 876 Q910 913 882 901 C833 921 786 877 818 836Z',
    ) +
    draw(sable, 7, 'M921 881 Q924 851 903 840 M879 906Q891 872 867 861 M809 839Q832 819 838 804') +
    draw(cocoa, 12, 'M633 685Q580 583 644 527') +
    path(
      cocoa,
      'M754 453Q733 466 676 442 Q733 453 735 429Z M819 612Q776 639 738 625 Q799 624 816 584Z M756 796 Q770 735 868 711L856 690 Q766 699 734 784Z M785 805 Q801 768 831 753 Q786 758 773 800Z',
    ) +
    rosette(649, 406, 29, 0.86) +
    rosette(695, 481, 29, 0.97) +
    rosette(582, 493, 25, 0.89) +
    rosette(691, 593, 63, 0.83) +
    rosette(715, 665, 49, 0.86) +
    rosette(775, 544, 53, 0.77) +
    coin(638, 461, 62, 0.62) +
    coin(628, 490, 38, 0.53) +
    coin(747, 601, 66, 0.6) +
    coin(674, 693, 43, 0.65) +
    coin(680, 542, 23, 0.62) +
    coin(648, 609, 80, 0.56) +
    coin(681, 738, 35, 0.46);
  return reach + tail + stride + body;
}

function grab() {
  const arm = path(
    butter,
    'M537 490 Q543 581 438 582 C323 583 208 487 159 445 Q127 451 109 424 Q80 416 90 391 Q76 362 105 350 Q110 337 131 341 Q144 334 162 346 C204 375 295 411 371 411',
    sable,
    12,
  );
  const mitt =
    path(
      milk,
      'M520 536 C422 640 202 486 163 440 Q130 447 111 419 Q87 416 96 391 Q83 360 111 355 Q115 340 134 347 Q145 340 162 352Q191 396 309 466 Q428 531 520 536Z',
    ) + draw(sable, 7, 'M91 389 Q101 366 129 370M107 422Q110 395 145 394 M106 351Q112 346 128 347');
  const bands =
    path(
      cocoa,
      'M200 371 Q243 387 223 432 Q213 457 219 479 Q188 447 205 413 Q211 399 200 371Z M254 389Q303 408 270 465 Q265 487 271 514 Q236 475 256 446Q273 413 254 389Z M322 409 Q349 426 330 472 Q320 507 329 542 Q301 515 304 484 Q321 422 298 403Z',
    ) +
    coin(180, 397, 59, 0.57) +
    rosette(365, 514, 99, 0.65) +
    coin(416, 550, 47, 0.64);
  return arm + mitt + bands;
}

export function pounce() {
  return (
    crest(shadow, field, grey) +
    stars(honey, [
      [397, 110, 22],
      [286, 147, 33],
      [340, 113],
      [865, 719],
      [822, 350, 31],
      [808, 391],
      [703, 316, 10],
    ]) +
    draw(milk, 5, 'M315 56 Q127 28 116 139') +
    line(113, 153, -7, 0.86, feather()) +
    draw('#356968', 22, 'M437 654Q297 649 151 577') +
    draw(foam, 7, 'M235 681L353 709Q430 724 468 720 M301 638Q412 678 474 664 M262 637L233 628') +
    stars(milk, [
      [379, 767, 39],
      [216, 656, 21],
      [291, 811],
      [440, 726],
      [458, 820, 17],
      [437, 851, 9],
      [215, 757],
      [195, 629],
    ]) +
    line(260, 874, -17, 0.8, sprig()) +
    line(226, 854, 103, 0.565, sprig()) +
    launch() +
    grab() +
    line(420, 333, 25, 0.93, side())
  );
}

// Four beats at a walk. Lift the forepaw, plant the opposite diagonal
// and let his tail finish the arc begun by the line in the first panel.
function trot() {
  const tail = curl(
    'treat',
    'M698 427 C912 514 990 136 743 130 Q629 124 628 231',
    'M853 359Q867 382 898 387L873 423 Q833 405 821 387Z M853 291Q912 308 950 286 L949 336Q886 350 852 324Z M846 248L926 220L908 178Q867 212 831 210Z M781 170L810 91L770 87Q778 136 753 168Z M680 195Q686 146 631 122L604 151Q646 180 645 205Z',
    'M654 151Q631 177 628 231',
    'M612 187Q604 212 612 234',
    58,
  );
  const far =
    path(
      tea,
      'M625 488 Q540 515 566 608 Q572 620 611 665 L550 762 Q490 749 480 785 Q454 822 498 836 L570 836 Q588 839 698 705 Q714 674 705 639 L734 529Z',
      sable,
      11,
    ) +
    path(butter, 'M550 757Q592 760 591 806 Q568 840 503 832 C451 833 495 750 550 767Z') +
    draw(sable, 7, 'M505 832Q493 819 506 798M536 836Q525 822 537 804') +
    path(cocoa, 'M573 721L557 744Q608 749 616 780L634 751Q620 729 573 721Z') +
    coin(599, 704, 20, 0.67);
  const farPaw =
    path(
      tea,
      'M325 503L365 731 Q304 728 309 759 Q290 787 323 804L427 806 C468 780 446 730 483 527Z',
      sable,
      11,
    ) +
    path(butter, 'M367 733Q403 763 439 753 Q446 783 423 801L329 798Q269 742 367 733Z') +
    draw(sable, 6, 'M334 801Q319 770 342 765 M368 803 Q354 783 372 765') +
    path(
      cocoa,
      'M361 699 Q402 673 438 683L442 704Q407 690 365 719Z M348 624Q403 643 448 608L439 639Q406 663 351 645Z',
    );
  const rump =
    path(
      tea,
      'M293 484Q328 345 486 364 C624 388 716 303 783 428 Q806 473 790 583 Q789 624 840 687 Q856 707 845 725 Q834 753 810 821 Q798 845 776 862 L706 863 Q667 866 680 828 Q682 802 741 793 Q786 705 754 691 Q686 662 623 586 Q565 573 508 603 Q438 631 366 602Z',
      sable,
      12,
    ) +
    path(butter, 'M326 531 C440 581 472 551 603 537 L638 591Q575 556 503 598 Q358 664 326 531Z') +
    path(milk, 'M760 759Q784 794 813 791 Q803 839 775 856 L708 857 C666 854 683 811 747 799Z') +
    draw(sable, 6, 'M703 858Q696 834 716 833M736 861 Q727 844 744 829M741 793 Q749 778 767 782') +
    draw(cocoa, 12, 'M645 602Q574 555 638 480');
  const coat =
    path(
      cocoa,
      'M486 363Q538 408 531 468 Q526 420 463 365Z M543 371 Q562 375 592 399 Q589 380 580 369Z M765 714Q792 744 844 724L835 745Q792 771 765 742Z',
    ) +
    rosette(566, 428, 20, 0.84) +
    rosette(550, 495, 8, 0.97) +
    rosette(634, 396, 4, 0.82) +
    rosette(706, 416, 39, 0.92) +
    rosette(687, 505, 23, 0.97) +
    rosette(749, 558, 68, 0.93) +
    rosette(695, 591, 22, 0.82) +
    rosette(755, 645, 35, 0.86) +
    coin(645, 447, -3, 0.74) +
    coin(749, 481, 40, 0.69) +
    coin(641, 548, 11, 0.66) +
    coin(686, 462, -6, 0.66) +
    coin(514, 555, -39, 0.81) +
    coin(788, 676, 37, 0.62) +
    coin(569, 552, -13, 0.62) +
    coin(739, 382, 44, 0.51) +
    coin(807, 696, 70, 0.41);
  const near =
    path(
      butter,
      'M298 506 Q324 605 231 688 Q209 677 179 699 Q136 741 195 776 Q261 811 307 770 Q467 646 458 543',
      sable,
      11,
    ) +
    path(
      milk,
      'M305 542 Q352 589 401 597 Q375 665 287 728 Q258 743 256 781 Q195 780 170 743 Q159 706 235 696 Q316 625 305 542Z',
    ) +
    draw(sable, 6, 'M189 768 Q173 748 200 729 M225 780 Q201 757 225 739 M231 688 Q261 692 273 708') +
    path(
      cocoa,
      'M243 676 Q295 676 318 753 Q319 715 293 695 Q268 673 263 653Z M275 632 Q344 649 353 722 L367 701Q359 650 284 610Z M389 653 Q368 603 299 597 Q355 589 396 619Z',
    ) +
    coin(400, 568, -11, 0.77) +
    coin(403, 606, 37, 0.57);
  return tail + far + farPaw + rump + coat + near;
}

export function prize() {
  const carry = line(
    310,
    382,
    -4,
    1.115,
    side() +
      line(-152, 137, 18, 0.789, feather()) +
      draw(sable, 8, 'M-153 89Q-147 119 -110 103') +
      draw(milk, 8, 'M-152 99Q-131 89 -117 98'),
  );
  return (
    crest('#435e72', field, grey) +
    stars(honey, [
      [127, 218, 22],
      [536, 181, 29],
      [527, 246],
      [789, 314, 28],
      [738, 287],
      [822, 250],
      [709, 231, 16],
    ]) +
    spot(516, 826, 315, 40, shadow) +
    trot() +
    carry +
    line(895, 788, 21, 0.459, sprig()) +
    line(697, 913, -88, 0.412, sprig()) +
    stars(milk, [
      [841, 560, 21],
      [901, 535, 8],
      [874, 596, 6],
      [846, 607, 6],
      [324, 862, 26],
      [440, 903, 8],
      [395, 870, 6],
      [365, 895, 8],
    ])
  );
}

// A little coda on the last house. He takes the catch to the opening
// of the striped felt cave seen on the Bed page.
export function cave() {
  const felt = '#e4d6bd',
    rib = '#766862';
  const shell = 'M81 619 C67 329 295 215 539 219 C851 224 999 477 869 742 Q807 862 295 828 Q83 818 81 619Z';
  const bed =
    path(felt, shell, sable, 12) +
    `<clipPath id="felt">${path(milk, shell)}</clipPath><g clip-path="url(#felt)">` +
    draw(
      rib,
      29,
      'M435 212 C162 225 49 602 195 814 M502 203 C214 256 133 597 277 840 M630 232C250 177 181 643 375 864',
    ) +
    draw(rib, 9, 'M485 192C159 253 128 622 249 842 M713 248C334 174 251 771 438 864') +
    draw(milk, 10, 'M149 452Q226 277 362 253M150 471L145 492 M645 258Q753 280 814 371') +
    '</g>' +
    path('#5b483d', 'M405 534C424 260 842 233 854 483Q859 662 637 688 Q386 680 405 534Z', sable, 12) +
    spot(634, 514, 197, 158, sable, -19);
  const prize = line(665, 623, -43, 1.055, feather());
  return (
    crest(shadow, grey, field) +
    path(butter, 'M227 56 A89 89 0 1 0 331 198Q198 210 227 56Z') +
    stars(milk, [
      [402, 124, 23],
      [536, 163, 17],
      [701, 113, 29],
      [113, 331, 22],
      [756, 198],
      [850, 277, 33],
      [318, 113],
      [592, 99],
      [780, 302],
      [262, 161, 14],
      [395, 177],
    ]) +
    spot(482, 796, 337, 62, shadow) +
    bed +
    line(625, 506, -8, 0.742, front()) +
    prize +
    path(milk, 'M439 568 C480 580 524 610 552 617 Q580 695 513 711 Q439 718 439 649Z', sable, 9) +
    draw(sable, 6, 'M465 694Q454 675 468 650M495 708Q481 687 503 663') +
    path(cocoa, 'M441 582Q485 585 496 621 Q470 608 439 600Z M502 599Q488 628 541 630Z') +
    path(milk, 'M701 647 Q716 601 778 575 Q811 668 765 689 Q750 702 730 696 Q698 702 701 647Z', sable, 9) +
    draw(sable, 6, 'M724 686Q736 672 723 645 M752 688Q766 662 753 645') +
    coin(763, 608, -41, 0.53) +
    line(267, 858, -25, 0.753, sprig()) +
    line(209, 850, 104, 0.565, sprig()) +
    stars(honey, [
      [509, 889, 26],
      [628, 883],
      [479, 874],
      [704, 845, 17],
    ])
  );
}
