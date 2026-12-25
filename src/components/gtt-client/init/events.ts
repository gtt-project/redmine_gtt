import { ResizeObserver } from '@juggle/resize-observer';

import { updatePermalinkCookie } from "../helpers";
import { syncSpatialFilters } from "../redmine/filters";
import { setBoxFilter, setDistanceFilter, zoomToExtent } from "../openlayers";

/**
 * Initialize event listeners for the GttClient instance.
 */
export function initEventListeners(this: any): void {
  handlePostRender.call(this);
  handleCollapsed.call(this);
  handleResize.call(this);
  handleIssueSelection.call(this);
  handleGttTabActivation.call(this);
  trackUserMapInteraction.call(this);
  handleFilters.call(this);
}

/**
 * Handles 'postrender' event to fix empty map issue by zooming to extent.
 */
function handlePostRender(this: any): void {
  this.map.once('postrender', (evt: any) => {
    // force=false: the first rendering can come after handleFilters restored
    // the view of an active spatial filter, which has to stay
    zoomToExtent.call(this, false);
  });
}

/**
 * Observes map element to zoom to extent when map is expanded from a collapsed state.
 */
function handleCollapsed(this: any): void {
  if (this.contents.collapsed) {
    const collapsedObserver = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.attributeName !== 'style') {
          return;
        }
        const mapDiv = mutation.target as HTMLDivElement;
        if (mapDiv && (mapDiv.style.display === 'block' || mapDiv.style.display === '')) {
          zoomToExtent.call(this, true);
          collapsedObserver.disconnect();
        }
      });
    });
    collapsedObserver.observe(this.map.getTargetElement(), { attributes: true, attributeFilter: ['style'] });
  }
}

/**
 * Handles map resizing for multiple maps by observing the map target element.
 * When the element transitions from hidden (zero size, e.g. inside the
 * initially hidden issue edit form) to visible, the map is additionally
 * zoomed to its features — this replaces the former edit/comment icon click
 * handler with its 500 ms setTimeout guess (#323): the observer reacts to
 * the actual size change, however the form was opened.
 */
function handleResize(this: any): void {
  const target = this.map.getTargetElement() as HTMLElement;
  let wasHidden = target.clientWidth === 0 || target.clientHeight === 0;
  const resizeObserver = new ResizeObserver((entries) => {
    this.maps.forEach((m: any) => {
      m.updateSize();
    });
    const rect = entries.at(-1)?.contentRect;
    if (!rect) {
      return;
    }
    const hidden = rect.width === 0 || rect.height === 0;
    if (wasHidden && !hidden) {
      zoomToExtent.call(this);
    }
    wasHidden = hidden;
  });
  resizeObserver.observe(target);
}

/**
 * Handles issue selection to zoom to selected map features when a table row is clicked.
 */
function handleIssueSelection(this: any): void {
  document.querySelectorAll<HTMLTableRowElement>('table.issues tbody tr').forEach((element) => {
    element.addEventListener('click', (evt) => {
      const currentTarget = evt.currentTarget as HTMLTableRowElement;
      const id = currentTarget.id.split('-')[1];
      const feature = this.vector.getSource().getFeatureById(id);

      // Skip the click handler when there is no vector feature
      if (!feature) {
        return;
      }

      this.map.getView().fit(feature.getGeometry().getExtent(), {
        size: this.map.getSize(),
      });
    });
  });
}


/**
 * Handles GTT tab activation to redraw the map when the tab is clicked.
 */
function handleGttTabActivation(this: any): void {
  document.querySelectorAll('#tab-gtt').forEach((element) => {
    element.addEventListener('click', () => {
      this.maps.forEach((m: any) => {
        m.updateSize();
      });
      zoomToExtent.call(this);
    });
  });
}

/**
 * Distinguishes genuine user interaction (drag, scroll zoom, control
 * buttons) from programmatic view changes such as the initial fit. Spatial
 * filter values restored from the query must only be overwritten by the
 * former (see syncSpatialFilters).
 */
function trackUserMapInteraction(this: any): void {
  this.userMovedMap = false;
  const markMoved = () => { this.userMovedMap = true; };
  this.map.on('pointerdrag', markMoved);
  const viewport = this.map.getViewport() as HTMLElement;
  viewport.addEventListener('wheel', markMoved, { passive: true });
  viewport.addEventListener('click', (evt: Event) => {
    if ((evt.target as HTMLElement).closest('.ol-control button')) {
      markMoved();
    }
  });
}

/**
 * Handles map filters and load event listeners for updating the map view.
 */
function handleFilters(this: any): void {
  const init = () => {
    // Check for active spatial filter rows. Core Redmine 6.x builds filter
    // rows as <div id="tr_...">, so don't constrain the element type.
    if (document.querySelector('#tr_bbox')) {
      this.filters.location = true;
    }
    if (document.querySelector('#tr_distance')) {
      this.filters.distance = true;
    }
    // With active spatial filters, restore the view the user filtered in
    // (force=false reads the permalink cookie) instead of fitting to the
    // result features. The filter shapes have to exist by then (they are
    // part of the fit), and the circle has to redraw after syncSpatialFilters
    // moved its center.
    this.map.on('moveend', syncSpatialFilters.bind(this));
    setDistanceFilter.call(this);
    setBoxFilter.call(this);
    zoomToExtent.call(this, false);
    // There is no moveend when the view did not change, but the filters need
    // the view from the start
    syncSpatialFilters.call(this);
    this.map.on('moveend', updatePermalinkCookie.bind(this));
  };
  window.addEventListener('load', () => {
    // Core builds the filter rows in a jQuery ready handler. jQuery runs
    // those asynchronously, which can be after the load event, so queue
    // behind them.
    if (typeof $ !== 'undefined') {
      $(init);
    } else {
      init();
    }
  });
}
