// The page's one script. It loads the loading screen's own code first (small: the toy, the
// lines, the bar) so it runs while the game's code, a separate and much larger chunk, is still
// on its way; then it loads the game (src/main.ts), which drives the bar through the build.
import { bootFailed } from './boot';
import { watch } from './again';

watch(); // (was the page before this one closed under the player?)

import('../main').catch((e) => { console.error(e); bootFailed(e); });
