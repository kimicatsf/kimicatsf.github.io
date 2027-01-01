import { back, bands, icon } from './kit.mjs';
import { utilities } from './home.mjs';

// Keep the old races discoverable without crowding the start screen.
export function about(g) {
  return `<section class="screen book colophon">
   <header class="bar">${back()}${utilities(g.p, false)}</header>
   <div class="supplement flip" data-scroll>
    <div class="pages">
     <article class="post">
      <p class="eyebrow">${bands} A note from Kimi</p>
      <h2>Those are <br>my stripes.</h2>
      <p>Look at the map. Now look at my cheek. The humans had to add a little gravel so you could get from one stripe to the other.</p>
      <p>I was born on July 7. That’s why I drive No.&nbsp;77. Check the time on the Ferry Building if you think that’s a coincidence.</p>
      <button data-act="sill" aria-label="Pet Kimi"><img width="340" height="155" alt="" src="assets/kimi-on-the-sill.svg"></button>
     </article>
     <div class="credits">
      <p class="eyebrow">Kimi Coast Circuit</p>
      <h3>The family business</h3>
      <p>Listen at idle. That’s Kimi’s real purr in the engine. Try Time Trial to race his parents, Sunny and Kiki Dee.</p>
      <p class="sources">Built with Three.js and meshoptimizer. Photography and textures from Poly Haven. Set in Fraunces and DM Sans. Crowd and gull sounds made with OpenAI Sound.</p>
      <nav aria-label="More from Kimi">
       <a href="about.html">Meet Kimi ${icon('arrow', 'end')}</a>
       <a href="race-arcade.html">Kimi Grand Prix ${icon('arrow', 'end')}</a>
       <a href="race-classic.html">Classic race · 2D ${icon('arrow', 'end')}</a>
      </nav>
     </div>
    </div>
   </div>
  </section>`;
}
