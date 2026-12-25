# Virtual list from scratch

A virtual list in vanilla JavaScript. It shows 100 entries with only 20 cards in the DOM, and reuses those cards as you scroll. No framework, no libraries, no build step.

**[Live demo](https://hamzamahrous.github.io/virtual-list-from-scratch/)**: open DevTools, scroll, and watch the number of `.card` elements stay at 20.

## How it works

- **When to load:** one `IntersectionObserver` watches a marker above the list and a marker below it. The demo leaves both visible on purpose.
- **What to load:** `start` and `end` track which pages are on screen.
- **Recycling:** the first two pages create 20 cards. After that, the 10 cards furthest behind the scroll get the new page's data and move to the other end of the pool.
- **Positioning:** cards are `position: absolute` and placed with `transform: translateY()`. Each position comes from the neighbour's position and measured height, so cards can have different heights.

## Usage

```js
import { VirtualList } from "./virtual-list.js";

const list = new VirtualList(document.body, {
  pageSize: 10,
  getPage: (page) => fetchPage(page), // Promise of an array, [] when there is no more data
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

## Known issues

- Reaching one marker while the other is still loading can show the wrong page.
- A last page with fewer than `pageSize` items breaks recycling.
- Very fast scrolling can show empty space until the data arrives.
- Text edited inside a card is lost when the card is recycled.

## Credits

I built this while taking [Front-End System Design](https://frontendmasters.com/courses/frontend-system-design) by Evgenii Ray on Frontend Masters.

- **From the [course repo](https://github.com/EvgeniiRay/fundamentals-of-frontend-system-design):** the exercise design, the `VirtualList` class outline and its small DOM helpers, `utils/`, and the base card markup and styles.
- **Written by me:** the list logic in `virtual-list.js` (observer handling, card pool, recycling, positioning in both directions), the card create/update functions in `index.html`, and the scroll container and positioning CSS.

MIT licensed, see [LICENSE](LICENSE).
