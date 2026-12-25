"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useId, useRef, useState, type MouseEventHandler, type ReactNode } from "react";
import type { FeatureCollection } from "geojson";

import type { RoutePlan } from './itinerary-routes';

type Selection = { index: number; openPopup?: boolean };

type MapControls = {
  select: (index: number, showPopup?: boolean) => void;
  reset: () => void;
  setPanning: (enabled: boolean) => void;
};

// Adapted from AAA Express Adventure’s SafariRouteMap, including the local geography fallback.
function SafariRouteMap({ route, selection, onSelect, onExplore, expanded = false, fullRoute }: {
  route: RoutePlan;
  selection: Selection;
  onSelect: (index: number) => void;
  onExplore?: (index: number) => void;
  expanded?: boolean;
  fullRoute?: { id: string; onOpen: MouseEventHandler<HTMLButtonElement> };
}) {
  const canvas = useRef<HTMLDivElement>(null);
  const controls = useRef<MapControls | null>(null);
  const currentSelection = useRef(selection);
  const callbacks = useRef({ onSelect, onExplore });
  const [ready, setReady] = useState(false);
  const [offline, setOffline] = useState(false);
  const [panning, setPanningSelected] = useState(false);

  useEffect(() => { callbacks.current = { onSelect, onExplore }; }, [onSelect, onExplore]);

  useEffect(() => {
    if (!canvas.current) return;
    const surface = canvas.current;
    const abort = new AbortController();
    let cleanup: (() => void) | undefined;

    async function mount() {
      const L = await import("leaflet");
      if (abort.signal.aborted) return;
      const { stops, segments } = route;
      const coordinates = stops.map(({ point }) => L.latLng(point[0], point[1]));
      const touchPointer = window.matchMedia("(pointer: coarse)");
      const instance = L.map(surface, {
        scrollWheelZoom: false,
        dragging: !touchPointer.matches,
        touchZoom: !touchPointer.matches,
        attributionControl: true,
        zoomControl: false,
        minZoom: 4,
        maxZoom: 17,
      });
      L.control.zoom({ position: "bottomleft" }).addTo(instance);
      function setPanning(enabled: boolean) {
        if (enabled) {
          instance.dragging.enable();
          instance.touchZoom.enable();
        } else {
          instance.dragging.disable();
          instance.touchZoom.disable();
        }
      }
      function updatePointer() {
        setPanning(!touchPointer.matches);
        setPanningSelected(false);
      }
      const resize = new ResizeObserver(() => instance.invalidateSize({ animate: false, pan: false }));
      cleanup = () => {
        resize.disconnect();
        touchPointer.removeEventListener("change", updatePointer);
        instance.remove();
      };
      touchPointer.addEventListener("change", updatePointer);
      resize.observe(surface);
      const style = getComputedStyle(surface);
      const forest = style.getPropertyValue("--forest").trim();
      const cream = style.getPropertyValue("--cream").trim();
      const sage = style.getPropertyValue("--sage").trim();
      instance.createPane("local-geography").style.zIndex = "190";
      const attribution = '<a href="https://www.naturalearthdata.com/">Natural Earth</a>';
      const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
        maxZoom: 17,
        referrerPolicy: "strict-origin",
      });
      let tilesLoaded = false;
      tiles.on("tileload", () => {
        if (!tilesLoaded) setOffline(false);
        tilesLoaded = true;
      });
      tiles.on("tileerror", () => { if (!tilesLoaded) setOffline(true); });
      tiles.addTo(instance);
      void fetch("/itinerary-assets/east-africa.geojson", { signal: abort.signal })
        .then(async (response) => response.ok ? await response.json() as FeatureCollection : null)
        .then((data) => {
          if (data && !abort.signal.aborted) {
            L.geoJSON(data, {
              pane: "local-geography", interactive: false, attribution,
              style: (feature) => feature?.properties?.water
                ? { stroke: false, fillColor: sage, fillOpacity: 0.52 }
                : { color: sage, weight: 1, fillColor: cream, fillOpacity: 1 },
            }).addTo(instance).bringToFront();
          }
        }).catch(() => undefined);

      if (segments.length > 0) L.polyline(segments.map(segment => segment.map(index => coordinates[index])), {
        className: "itinerary-map-route",
        color: forest,
        weight: expanded ? 6 : 3,
        dashArray: expanded ? "12 10" : "4 7",
        lineCap: "round",
        interactive: false,
      }).addTo(instance);
      const pinSize = expanded ? 36 : 32;
      const routeBounds = L.latLngBounds(coordinates);
      function reset() {
        instance.closePopup();
        instance.fitBounds(routeBounds, {
          padding: expanded ? [52, 52] : [34, 50],
          maxZoom: coordinates.length === 1 ? 11 : 14,
          animate: false,
        });
      }
      reset();
      const popup = L.popup({
        minWidth: 135,
        autoPanPadding: [12, 12],
        autoPanPaddingTopLeft: [62, 56],
      });
      const markers = coordinates.map((point, index) => {
        const number = document.createElement("span");
        number.textContent = String(index + 1);
        number.setAttribute("aria-hidden", "true");
        const marker = L.marker(point, {
          icon: L.divIcon({
            className: "itinerary-pin",
            iconSize: [pinSize, pinSize],
            iconAnchor: [pinSize / 2, pinSize / 2],
            html: number,
          }),
          keyboard: true,
          title: stops[index].name,
        }).addTo(instance);
        const selectMarker = () => callbacks.current.onSelect(index);
        marker.on("click", selectMarker);
        marker.getElement()?.addEventListener("keydown", (event) => {
          if (event.key === " " || event.key === "Enter") {
            event.preventDefault();
            event.stopPropagation();
            selectMarker();
          }
        });
        return marker;
      });

      function showStop(index: number, showPopup = false) {
        markers.forEach((marker, markerIndex) => {
          const element = marker.getElement();
          if (!element) return;
          const selected = markerIndex === index;
          const visit = stops[markerIndex];
          marker.setZIndexOffset(selected ? 1000 : 0);
          element.classList.toggle("is-active", selected);
          element.setAttribute("aria-label", "Map stop " + (markerIndex + 1) + ": " + visit.name);
          element.setAttribute("aria-pressed", String(selected));
        });
        const stop = stops[index];
        if (!stop || !expanded || !showPopup) {
          instance.closePopup();
          return;
        }
        const content = document.createElement("div");
        const title = document.createElement("strong");
        const action = document.createElement("button");
        title.textContent = stop.name;
        action.type = "button";
        action.textContent = "Explore this stop →";
        action.addEventListener("click", () => {
          instance.closePopup();
          callbacks.current.onExplore?.(index);
        });
        instance.panInside(coordinates[index], { padding: [26, 26], animate: false });
        popup.options.maxWidth = Math.min(240, surface.clientWidth - 118);
        popup.options.offset = L.point(0, -pinSize / 2);
        content.append(title);
        if (callbacks.current.onExplore && stop.dayIndex >= 0) content.append(action);
        popup.setLatLng(coordinates[index]).setContent(content).openOn(instance);
      }

      controls.current = { select: showStop, reset, setPanning };
      showStop(currentSelection.current.index, currentSelection.current.openPopup);
      setReady(true);
    }

    const observer = new IntersectionObserver((entries) => {
      if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
      observer.disconnect();
      void mount().catch(() => { if (!abort.signal.aborted) setOffline(true); });
    }, { rootMargin: "120px" });
    observer.observe(surface);
    return () => {
      abort.abort();
      observer.disconnect();
      controls.current = null;
      cleanup?.();
    };
  }, [expanded, route]);

  useEffect(() => {
    currentSelection.current = selection;
    controls.current?.select(selection.index, selection.openPopup);
  }, [selection]);

  return (
    <div className="itinerary-map-shell" data-map-ready={ready} data-local-map={offline && ready}>
      <div ref={canvas} className="itinerary-map-canvas" data-map-runtime="" role="region"
        aria-label="Interactive trip route map" />
      <div className="itinerary-map-controls">
        {fullRoute && (
          <button type="button" className="itinerary-expand-map" aria-haspopup="dialog"
            aria-controls={fullRoute.id} onClick={fullRoute.onOpen}>
            <img src="/media/6aff6357f87ec344.svg" alt="" width="17" height="17" />
            Expand map
          </button>
        )}
        <button type="button" disabled={!ready} onClick={() => controls.current?.reset()}>Fit route</button>
      </div>
      <button type="button" className="itinerary-map-pan" disabled={!ready} aria-pressed={panning}
        onClick={() => {
          controls.current?.setPanning(!panning);
          setPanningSelected(!panning);
        }}>
        Pan map
      </button>
      {offline && !ready && <span className="itinerary-map-unavailable" role="status">Map unavailable</span>}
    </div>
  );
}

type Day = { title: string; description: string; content: ReactNode }
type DaySelection = Selection & { dayIndex: number }

function AdventureRouteMap({ title, days, route, selection, onSelectStop, onExploreDay }: {
  title: string;
  days: Day[];
  route: RoutePlan;
  selection: DaySelection;
  onSelectStop: (index: number) => void;
  onExploreDay: (dayIndex: number, stopIndex?: number) => void;
}) {
  const dialogId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  const stopList = useRef<HTMLOListElement>(null);
  const stopToExplore = useRef<DaySelection>(null);
  const [fullRoute, setFullRoute] = useState<DaySelection>();
  const { stops, partial, segments } = route;
  const selectedName = stops[selection.index]?.name ?? days[selection.dayIndex]?.title;
  const fullStop = fullRoute && stops[fullRoute.index];
  const fullDayIndex = fullStop && fullStop.dayIndices.includes(fullRoute.dayIndex)
    ? fullRoute.dayIndex : fullStop?.dayIndex ?? -1;
  const fullDay = days[fullDayIndex];

  useEffect(() => {
    const list = stopList.current;
    const row = list?.querySelector('[aria-pressed="true"]');
    if (!list || !row) return;
    const viewport = list.getBoundingClientRect();
    const bounds = row.getBoundingClientRect();
    list.scrollTop += bounds.top < viewport.top
      ? bounds.top - viewport.top : Math.max(0, bounds.bottom - viewport.bottom);
  }, [fullRoute?.index]);

  function selectFullStop(index: number) {
    setFullRoute(current => ({
      index,
      dayIndex: current?.index === index ? current.dayIndex : stops[index].dayIndex,
      openPopup: true,
    }));
  }

  function exploreFullStop() {
    if (!fullRoute || !fullDay) return;
    stopToExplore.current = { index: fullRoute.index, dayIndex: fullDayIndex };
    dialog.current?.close();
  }

  return (
    <div className="adventure-route-map">
      <h3>{days.length ? "Your route" : "Places on this trip"}</h3>
      {stops.length > 0 && <SafariRouteMap route={route} selection={selection} onSelect={onSelectStop} fullRoute={{
        id: dialogId,
        onOpen: (event) => {
          if (!dialog.current || dialog.current.open) return;
          expandButton.current = event.currentTarget;
          setFullRoute({ index: Math.max(selection.index, 0), dayIndex: selection.dayIndex });
          dialog.current.showModal();
          closeButton.current?.focus({ preventScroll: true });
        },
      }} />}
      <div className="adventure-map-days">
        {segments.length > 0 && <p className="adventure-map-note">Route lines show the order of mapped stops.</p>}
        {partial && <p className="adventure-map-note">Selected locations from this itinerary are shown.</p>}
        {days.length > 0 && <div className="itinerary-day-links" role="group" aria-label="Itinerary days">
          {days.map((day, index) => (
            <button type="button" key={day.title} title={day.title} aria-controls={"adventure-day-" + (index + 1)}
              aria-current={selection.dayIndex === index ? "true" : undefined}
              onClick={() => onExploreDay(index)}>Day {index + 1}</button>
          ))}
        </div>}
        {selectedName && <p className="itinerary-route-selection" aria-live="polite">{selectedName}</p>}
      </div>
      {stops.length > 0 && <dialog id={dialogId} className="adventure-map-dialog" ref={dialog}
        aria-labelledby={dialogId + "-title"}
        onClick={event => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        onClose={() => {
          if (dialog.current?.open) return;
          setFullRoute(undefined);
          const stop = stopToExplore.current;
          stopToExplore.current = null;
          if (stop) onExploreDay(stop.dayIndex, stop.index);
          else expandButton.current?.focus({ preventScroll: true });
        }}>
        <header className="adventure-map-dialog-header">
          <h3 id={dialogId + "-title"}>{title}</h3>
          <button ref={closeButton} type="button" aria-label="Close route map" onClick={() => dialog.current?.close()}>
            <span aria-hidden="true">×</span>
          </button>
        </header>
        {fullRoute && fullStop && (
          <div className="adventure-map-dialog-layout">
            <SafariRouteMap route={route} selection={fullRoute} onSelect={selectFullStop}
              onExplore={fullDay ? exploreFullStop : undefined} expanded />
            <div className="adventure-map-stop-panel">
              <h4>Route stops</h4>
              <ol ref={stopList} role="list" aria-label="Route stops">
                {stops.map((stop, index) => (
                  <li key={index}>
                    <button type="button" aria-pressed={fullRoute.index === index} onClick={() => selectFullStop(index)}>
                      <span className="adventure-map-stop-number" aria-hidden="true">{index + 1}</span>
                      <span>
                        <strong>{stop.name}</strong>
                        {stop.dayIndices.length > 0 && <small>
                          {stop.dayIndices.length === 1 ? "Day " : "Days "}
                          {stop.dayIndices.map(dayIndex => dayIndex + 1).join(", ")}
                        </small>}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
              <section className="adventure-map-stop-detail" aria-label="Selected stop">
                <h4 aria-live="polite">{fullStop.name}</h4>
                {fullDay && <>
                  <strong>Day {fullDayIndex + 1} · {fullDay.title}</strong>
                  <p>{fullDay.description}</p>
                  <button type="button" onClick={exploreFullStop}>View day {fullDayIndex + 1} →</button>
                </>}
              </section>
            </div>
          </div>
        )}
      </dialog>}
    </div>
  );
}

export function AdventureItinerary({ title, days, route, quote, children }: {
  title: string;
  days: Day[];
  route: RoutePlan;
  quote: ReactNode;
  children?: ReactNode;
}) {
  const [selection, setSelection] = useState<DaySelection>({ index: route.dayStops[0] ?? 0, dayIndex: 0 });
  const [opened, setOpened] = useState(() => new Set(days.keys()));
  const summaries = useRef<(HTMLElement | null)[]>([]);
  const sidebar = useRef<HTMLDivElement>(null);
  const allOpen = opened.size === days.length;

  useEffect(() => {
    const rail = sidebar.current;
    if (!rail) return;

    function fitSidebar() {
      if (!rail?.offsetWidth) return;
      const { width, height } = rail.getBoundingClientRect();
      const scale = width / rail.offsetWidth;
      // A tall sidebar travels with the page until its bottom fits in the viewport.
      rail.style.setProperty("--itinerary-sidebar-fit-top", (window.innerHeight - height - 16) / scale + "px");
    }

    const resize = new ResizeObserver(fitSidebar);
    resize.observe(rail);
    window.addEventListener("resize", fitSidebar);
    fitSidebar();
    return () => {
      resize.disconnect();
      window.removeEventListener("resize", fitSidebar);
    };
  }, []);

  function selectDay(dayIndex: number) {
    setSelection({ index: route.dayStops[dayIndex] ?? -1, dayIndex });
  }

  function exploreDay(dayIndex: number, stopIndex = route.dayStops[dayIndex] ?? -1) {
    setSelection({ index: stopIndex, dayIndex });
    setOpened((current) => current.has(dayIndex) ? current : new Set(current).add(dayIndex));
    requestAnimationFrame(() => {
      const summary = summaries.current[dayIndex];
      summary?.focus({ preventScroll: true });
      summary?.parentElement?.scrollIntoView({ block: "start" });
    });
  }

  function toggleDay(dayIndex: number) {
    const isOpen = opened.has(dayIndex);
    setOpened((current) => {
      const next = new Set(current);
      if (isOpen) next.delete(dayIndex);
      else next.add(dayIndex);
      return next;
    });
    if (!isOpen) selectDay(dayIndex);
  }

  return (
    <div className="journey-layout">
      <div className="itinerary-sidebar" ref={sidebar}>
        <AdventureRouteMap title={title} days={days} route={route} selection={selection} onExploreDay={exploreDay}
          onSelectStop={(index) => {
            const dayIndex = route.stops[index].dayIndex;
            setSelection({ index, dayIndex: dayIndex >= 0 ? dayIndex : selection.dayIndex });
          }} />
        {quote}
      </div>
      {days.length > 0 ? <div className="adventure-day-list">
        <div className="adventure-day-toolbar">
          <p>{days.length} {days.length === 1 ? "day" : "days"}</p>
          <button type="button" onClick={() => setOpened(allOpen ? new Set() : new Set(days.keys()))}>
            {allOpen ? "Collapse all days" : "Show all days"}
          </button>
        </div>
        {days.map((day, index) => (
          <details id={"adventure-day-" + (index + 1)} key={day.title} open={opened.has(index)}>
            <summary ref={node => { summaries.current[index] = node; }} onClick={(event) => {
              event.preventDefault();
              toggleDay(index);
            }}>
              <small>Day {index + 1}</small>
              <h3>{day.title}</h3>
              <img src="/itinerary-assets/itinerary-chevron.svg" width="28" height="28" alt="" />
            </summary>
            {day.content}
          </details>
        ))}
      </div> : <div className="adventure-day-list">{children}</div>}
    </div>
  );
}
