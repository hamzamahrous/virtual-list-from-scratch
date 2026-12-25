import { intersectionObserver } from "./utils/observer.js";

/**
 * Standard Margin between cards
 * @type {number}
 */
const MARGIN = 16;

/**
 * How far outside the visible area a marker already triggers a load, in pixels
 * @type {number}
 */
const PRELOAD = 200;

/**
 * Returns top and bottom observer elements
 * @returns {[HTMLElement,HTMLElement]}
 */
const getObservers = () => [
  document.getElementById("top-observer"),
  document.getElementById("bottom-observer"),
];

/**
 * Returns a virtual list container
 * @returns {HTMLElement}
 */
function getVirtualList() {
  return document.getElementById("virtual-list");
}

/**
 * Returns a main app container
 * @returns {HTMLElement}
 */
function getContainer() {
  return document.getElementById("container");
}

/**
 * Returns `data-y` attribute of the HTMLElement, if value is provided
 * additionally updates the attribute
 *
 * @param element {HTMLElement}
 * @param value {string | number}
 * @returns {?number}
 */
function y(element, value = undefined) {
  if (value != null) {
    element?.setAttribute("data-y", value);
  }
  const y = element?.getAttribute("data-y");
  if (y !== "" && y != null && +y === +y) {
    return +y;
  }
  return null;
}

/**
 * Returns a CSS Transform Style string to Move Element by certain amount of pixels
 * @param value      - value in pixels
 * @returns {string}
 */
function translateY(value) {
  return `translateY(${value}px)`;
}

/**
 * Starter skeleton
 */
export class VirtualList {
  /**
   * @param root
   * @param props {{
   *     getPage: <T>(p: number) => Promise<T[]>,
   *     getTemplate: <T>(datum: T) => HTMLElement,
   *     updateTemplate: <T>(datum: T, element: HTMLElement) => HTMLElement,
   *     pageSize: number
   * }}
   */
  constructor(root, props) {
    this.props = { ...props };
    this.root = root;
    this.start = 0;
    this.end = 0;
    this.pool = [];
    this.poolLimit = props.pageSize * 2;
    this.pages = []; // data of every loaded page
    this.pageCount = Infinity; // unknown until the last page is reached
    this.isLoading = false;
  }

  /**
   * Returns an HTML Representation of the component, should have the following structure:
   * #container>
   *    #top-observer+
   *    #virtual-list+
   *    #bottom-observer
   * @returns {string}
   */
  toHTML() {
    /**
     * Part 1 - App Skeleton
     */
    return `
        <div id="container">
            <div id="top-observer">Top Observer</div>
            <div id="virtual-list"></div>
            <div id="bottom-observer">Bottom Observer</div>
        </div>
    `.trim();
  }

  /**
   * @returns void
   */
  #effect() {
    const [top, bottom] = getObservers();
    const observe = (marker, rootMargin) =>
      intersectionObserver(
        [marker],
        (entries) => this.#handleIntersectionObserver(entries),
        { root: getContainer(), threshold: 0.2, rootMargin },
      );

    this.observers = [
      // The huge bottom margin also catches a jump to above the first card
      observe(top, `${PRELOAD}px 0px 1000000px 0px`),
      observe(bottom, `0px 0px ${PRELOAD}px 0px`),
    ];

    // A card can grow while it is edited, so the cards below it have to move
    getVirtualList().addEventListener("input", () =>
      this.#updateElementsPosition("down"),
    );
  }

  /**
   * @returns void
   */
  render() {
    this.root.innerHTML = this.toHTML();
    this.#effect();
  }

  /**
   * Handles observer intersection entries
   * @param entries {IntersectionObserverEntry[]}
   */
  #handleIntersectionObserver(entries) {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        if (entry.target.id === "top-observer") void this.#handleTopObserver();
        else void this.#handleBottomObserver();
      }
    });
  }

  async #handleBottomObserver() {
    if (this.end >= this.pageCount) return;

    await this.#load(this.end, (data) => {
      // An empty or short page means there is nothing after it
      if (data.length < this.props.pageSize) {
        this.pageCount = data.length ? this.end + 1 : this.end;
      }
      if (!data.length) return;
      this.end++;

      if (this.pool.length < this.poolLimit) {
        const fragment = document.createDocumentFragment();
        data.forEach((datum) => {
          const template = this.props.getTemplate(datum);
          this.pool.push(template);
          fragment.appendChild(template);
        });
        getVirtualList().appendChild(fragment);
      } else {
        this.start++;
        const [toRecycle, unchanged] = [
          this.pool.slice(0, this.props.pageSize),
          this.pool.slice(this.props.pageSize),
        ];
        this.pool = unchanged.concat(toRecycle);

        this.#updateData(toRecycle, data);
      }

      this.#updateElementsPosition("down");
    });
  }

  async #handleTopObserver() {
    if (this.start === 0) return;

    await this.#load(this.start - 1, (data) => {
      this.start--;
      this.end--;

      const [unchanged, toRecycle] = [
        this.pool.slice(0, this.props.pageSize),
        this.pool.slice(this.props.pageSize),
      ];

      this.pool = toRecycle.concat(unchanged);
      this.#updateData(toRecycle, data);
      this.#updateElementsPosition("top");
    });
  }

  /**
   * Gets a page and passes it to `showPage`. Only one load runs at a time.
   * Loaded pages are kept in memory, so scrolling back doesn't wait for them.
   *
   * @param page {number}
   * @param showPage {(data: T[]) => void}
   */
  async #load(page, showPage) {
    if (this.isLoading) return;
    this.isLoading = true;
    try {
      this.pages[page] ??= await this.props.getPage(page);
      showPage(this.pages[page]);
    } finally {
      this.isLoading = false;
    }
    this.#recheckMarkers();
  }

  /**
   * An observer only reports changes, so a marker that became visible during
   * a load would be missed. Observing it again makes it report once more.
   */
  #recheckMarkers() {
    getObservers().forEach((marker, index) => {
      this.observers[index].unobserve(marker);
      this.observers[index].observe(marker);
    });
  }

  /**
   * Function uses `props.getTemplate` to update the html elements
   * using provided data
   *
   * @param elements {HTMLElement[]} - HTML Elements to update
   * @param data {T[]} - Data to use for update
   */
  #updateData(elements, data) {
    elements.forEach((element, index) => {
      // A short last page leaves some cards without data
      element.hidden = index >= data.length;
      if (!element.hidden) this.props.updateTemplate(data[index], element);
    });
  }

  /**
   * Move elements on the screen using CSS Transform
   *
   * @param direction {"top" | "down" }
   */
  #updateElementsPosition(direction) {
    const [top, bottom] = getObservers();
    if (direction === "down") {
      this.pool.forEach((p, index) => {
        if (index === 0) {
          if (y(p) === null) y(p, 0);
        } else {
          const prevY = y(this.pool[index - 1]);
          const newY = prevY + MARGIN * 2 + this.pool[index - 1].offsetHeight;
          p.style.transform = translateY(newY);
          y(p, newY);
        }
      });
    } else if (direction === "top") {
      for (let i = this.props.pageSize - 1; i >= 0; i--) {
        const nextY = y(this.pool[i + 1]);
        const newY = nextY - this.pool[i].offsetHeight - MARGIN * 2;
        y(this.pool[i], newY);
        this.pool[i].style.transform = translateY(newY);
      }

      // If heights changed since the first page was last shown, it no longer
      // lands on 0. Move everything back, and the scroll with it.
      const drift = y(this.pool[0]);
      if (this.start === 0 && drift !== 0) {
        this.pool.forEach((p) => {
          y(p, y(p) - drift);
          p.style.transform = translateY(y(p));
        });
        getContainer().scrollTop -= drift;
      }
    }

    top.style.transform = translateY(y(this.pool[0]));
    const lastCard = this.pool.findLast((p) => !p.hidden);
    const lastCardY = y(lastCard);
    const lastCardH = lastCard.offsetHeight;
    const bottomObserverY = lastCardY + MARGIN * 3 + lastCardH;
    bottom.style.transform = translateY(bottomObserverY);
  }
}
