# Virtual list from scratch

A virtual list in vanilla JavaScript. It shows 100 entries with only 20 cards in the DOM, and reuses those cards as you scroll. No framework, no libraries, no build step.

**[Live demo](https://hamzamahrous.github.io/virtual-list-from-scratch/)**: open DevTools, scroll, and watch the number of `.card` elements stay at 20.

## How it works

- **When to load:** an `IntersectionObserver` watches a marker above the list, and another watches a marker below it. The demo leaves both markers visible on purpose. Only one load runs at a time.
- **What to load:** `start` and `end` track which pages are on screen.
- **Recycling:** the first two pages create 20 cards. After that, the 10 cards furthest behind the scroll get the new page's data and move to the other end of the pool.
- **Scrolling back:** loaded pages stay in memory, so going back up doesn't wait for the network. Only the DOM stays small.
- **Positioning:** cards are `position: absolute` and placed with `transform: translateY()`. Each position comes from the neighbour's position and measured height, so cards can have different heights.

## Usage

```js
import { VirtualList } from "./virtual-list.js";

const list = new VirtualList(document.body, {
  pageSize: 10,
  getPage: (page) => fetchPage(page), // Promise of an array, fewer than pageSize items (or []) means the end
  getTemplate: (item) => createCard(item), // returns a new element
  updateTemplate: (item, element) => updateCard(item, element), // reuses an element
});

list.render();
```

## Run it locally

JavaScript modules don't load from `file://`, so use any local server:

```
npx serve
```

## Known limits

- Scrolling down faster than the data arrives stops at the last loaded card until the next page is ready.
- Loaded pages are never dropped from memory, so a very long list would need a limit.
- Edits are kept in memory only. Reloading the page resets them.
- If a load fails, it is retried only when you scroll away from the marker and back.

## Credits

I built this while taking [Front-End System Design](https://frontendmasters.com/courses/frontend-system-design) by Evgenii Ray on Frontend Masters.

- **From the [course repo](https://github.com/EvgeniiRay/fundamentals-of-frontend-system-design):** the exercise design, the `VirtualList` class outline and its small DOM helpers, `utils/`, and the base card markup and styles.
- **Written by me:** the list logic in `virtual-list.js` (observer handling, card pool, recycling, positioning in both directions), the card create/update functions in `index.html`, and the scroll container and positioning CSS.

MIT licensed, see [LICENSE](LICENSE).
