import { useEffect, useRef, useState } from "react";
import { LOCATION } from "../data/place";
import { DELIVERY, deliveryFee, deliveryKm, inDeliveryArea } from "../lib/order";
import { peso } from "../lib/booking";

// Delivery pin: the guest's EXACT spot, so the rider finds the door. "Use my exact location" (GPS),
// then drag the pin or tap the map to fine-tune; Satellite shows rooftops. Leaflet + OpenStreetMap,
// loaded only when Delivery is picked so the menu page stays light.
// value: { lat, lng, acc? } | null;  onChange(pin)
export default function PinPicker({ value, onChange }) {
  const box = useRef(null);
  const map = useRef(null); // { L, map, marker, accuracy, layers }
  const [ready, setReady] = useState(false);
  const [satellite, setSatellite] = useState(false);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState("");
  const change = useRef(onChange);
  change.current = onChange;

  // build the map once
  useEffect(() => {
    let alive = true;
    (async () => {
      const [{ default: L }] = await Promise.all([import("leaflet"), import("leaflet/dist/leaflet.css")]);
      if (!alive || !box.current) return;
      const m = L.map(box.current, { zoomControl: true, attributionControl: true });
      const layers = {
        street: L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }),
        satellite: L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
          maxZoom: 19,
          attribution: "Imagery © Esri",
        }),
      };
      layers.street.addTo(m);
      // the delivery area (shifted inland from the cafe, so it covers land, not sea), and the cafe itself
      const area = L.circle([DELIVERY.center.lat, DELIVERY.center.lng], { radius: DELIVERY.radiusKm * 1000, color: "#2f625e", weight: 1.5, fillOpacity: 0.05, interactive: false }).addTo(m);
      m.fitBounds(area.getBounds(), { padding: [8, 8] });
      L.marker([LOCATION.lat, LOCATION.lng], { icon: cafeIcon(L), interactive: false, keyboard: false }).addTo(m);

      const marker = L.marker([LOCATION.lat, LOCATION.lng], { icon: pinIcon(L), draggable: true, autoPan: true, title: "Delivery pin" });
      const accuracy = L.circle([LOCATION.lat, LOCATION.lng], { radius: 0, color: "#81d8d0", weight: 1, fillOpacity: 0.15, interactive: false });
      const place = (lat, lng, acc) => change.current({ lat, lng, ...(acc ? { acc } : {}) });
      marker.on("dragend", () => {
        const p = marker.getLatLng();
        place(p.lat, p.lng);
      });
      m.on("click", (e) => place(e.latlng.lat, e.latlng.lng));
      map.current = { L, map: m, marker, accuracy, layers };
      setReady(true);
      // the drawer may still be animating in: measure again once it has settled
      setTimeout(() => (m.invalidateSize(), m.fitBounds(area.getBounds(), { padding: [8, 8] })), 350);
    })();
    return () => {
      alive = false;
      map.current?.map.remove();
      map.current = null;
    };
  }, []);

  // keep the marker (and GPS accuracy ring) on the chosen pin
  useEffect(() => {
    const mm = map.current;
    if (!ready || !mm) return;
    if (!value) {
      mm.marker.remove();
      mm.accuracy.remove();
      return;
    }
    mm.marker.setLatLng([value.lat, value.lng]).addTo(mm.map);
    if (value.acc) mm.accuracy.setLatLng([value.lat, value.lng]).setRadius(value.acc).addTo(mm.map);
    else mm.accuracy.remove();
  }, [ready, value]);

  useEffect(() => {
    const mm = map.current;
    if (!ready || !mm) return;
    mm.layers[satellite ? "street" : "satellite"].remove();
    mm.layers[satellite ? "satellite" : "street"].addTo(mm.map);
  }, [ready, satellite]);

  function locate() {
    if (!navigator.geolocation) return setGpsError("This browser can't share its location. Drag the pin instead.");
    setLocating(true);
    setGpsError("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const acc = Math.round(coords.accuracy);
        onChange({ lat: coords.latitude, lng: coords.longitude, acc });
        map.current?.map.flyTo([coords.latitude, coords.longitude], 18, { duration: 0.8 });
      },
      (err) => {
        setLocating(false);
        setGpsError(
          err.code === err.PERMISSION_DENIED
            ? "Location is blocked for this site. Allow it in your browser settings, or drag the pin to your spot."
            : "We couldn't get your location. Step outside or near a window and try again, or drag the pin."
        );
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
    );
  }

  const ok = value && inDeliveryArea(value);
  const km = value && deliveryKm(value);
  const fee = ok && deliveryFee(value);

  return (
    <div className="mt-4 rounded-2xl border-2 border-teal-deep/25 bg-white p-3">
      <button
        type="button"
        onClick={locate}
        disabled={locating}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-teal-deep px-5 py-3 font-bold text-cream transition-transform duration-150 active:scale-[0.98] disabled:cursor-wait disabled:opacity-80"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="size-5">
          <circle cx="12" cy="12" r="3.5" />
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
          <circle cx="12" cy="12" r="7.5" />
        </svg>
        {locating ? "Finding you…" : value?.acc ? "Update my location" : "Use my exact location"}
      </button>

      <div className="relative isolate mt-3 overflow-hidden rounded-xl ring-1 ring-espresso/15">
        <div ref={box} className="h-64 w-full bg-parchment sm:h-72" role="application" aria-label="Map: tap or drag the pin to where we should deliver" />
        <button
          type="button"
          onClick={() => setSatellite((s) => !s)}
          className="absolute top-2 right-2 z-[500] rounded-full bg-white px-3 py-1.5 text-xs font-bold text-espresso shadow ring-1 ring-espresso/15"
        >
          {satellite ? "Map" : "Satellite"}
        </button>
        {!ready && <p className="absolute inset-0 grid place-items-center text-sm text-espresso/60">Loading map…</p>}
      </div>

      <p className="mt-2 text-xs text-espresso/70">Tap the map or drag the pin onto your door. Zoom in so the rider can find you.</p>
      <div role="status" aria-live="polite" className="mt-2 text-sm font-semibold">
        {gpsError && <p className="text-[#a3402a]">{gpsError}</p>}
        {!value && !gpsError && <p className="text-espresso/70">No pin yet.</p>}
        {value && ok && (
          <p className="text-teal-deep">
            ✓ Pin set, {km.toFixed(1)} km from Wander · {peso(fee.amount * 100)} delivery
            {value.acc ? <span className="font-normal text-espresso/70"> · GPS accurate to about {value.acc} m{value.acc > 50 ? ", so please check the pin" : ""}</span> : null}
          </p>
        )}
        {value && !ok && (
          <p className="text-[#a3402a]">
            That pin is outside our delivery area ({km.toFixed(1)} km from Wander). We only deliver inside the circle on the map. Choose pickup instead, or move the pin.
          </p>
        )}
      </div>
    </div>
  );
}

const pinIcon = (L) =>
  L.divIcon({
    className: "",
    iconSize: [36, 46],
    iconAnchor: [18, 44],
    html: '<svg viewBox="0 0 36 46" width="36" height="46" aria-hidden="true"><path d="M18 1C8.6 1 1 8.4 1 17.6 1 30 18 45 18 45s17-15 17-27.4C35 8.4 27.4 1 18 1Z" fill="#a3402a" stroke="#fff" stroke-width="2"/><circle cx="18" cy="17" r="6" fill="#fff"/></svg>',
  });

const cafeIcon = (L) =>
  L.divIcon({
    className: "",
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    html: '<div style="width:30px;height:30px;border-radius:50%;background:#2f625e;color:#fff;display:grid;place-items:center;font:700 12px sans-serif;box-shadow:0 2px 6px rgb(0 0 0/.3)" title="Wander">W</div>',
  });
