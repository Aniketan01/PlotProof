import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { parseCoordinates } from '../lib/format';

export default function ParcelMap({ lands = [], height = '420px' }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;

    if (!mapRef.current) {
      mapRef.current = L.map(containerRef.current).setView([12.9716, 77.5946], 7);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
      }).addTo(mapRef.current);
    }

    const map = mapRef.current;
    const layerGroup = L.layerGroup().addTo(map);
    const bounds = [];

    for (const land of lands) {
      const pos = parseCoordinates(land.coordinates);
      if (!pos) continue;
      bounds.push(pos);

      const [lat, lng] = pos;
      // Approximate parcel boundary box (~60m x 50m) around center coordinates
      const dLat = 0.00035;
      const dLng = 0.00045;
      const poly = L.polygon(
        [
          [lat - dLat, lng - dLng],
          [lat - dLat, lng + dLng],
          [lat + dLat, lng + dLng],
          [lat + dLat, lng - dLng]
        ],
        {
          color: land.status === 'Transferred' ? '#64748b' : '#0f766e',
          fillColor: land.status === 'Transferred' ? '#94a3b8' : '#14b8a6',
          fillOpacity: 0.25,
          weight: 2
        }
      ).addTo(layerGroup);

      const marker = L.circleMarker(pos, {
        radius: 7,
        color: '#064e3b',
        fillColor: '#10b981',
        fillOpacity: 0.9,
        weight: 2
      }).addTo(layerGroup);

      const popupHtml = `
        <div style="font-family:sans-serif;font-size:12px;line-height:1.4">
          <strong>${land.survey_number}</strong> · ${land.property_type}<br/>
          <span>${land.location}</span><br/>
          <span>Area: <b>${land.area}</b></span><br/>
          <span>Owner: <b>${land.current_owner}</b></span><br/>
          <span>Status: <b>${land.status}</b></span>
        </div>
      `;
      marker.bindPopup(popupHtml);
      poly.bindPopup(popupHtml);
    }

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
    }

    return () => {
      layerGroup.remove();
    };
  }, [lands]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  return (
    <div className="card overflow-hidden p-0">
      <div className="flex items-center justify-between border-b border-line bg-subtle/60 px-4 py-2.5 text-xs text-muted">
        <span>Interactive Parcel & Boundary Map (OpenStreetMap)</span>
        <span>{lands.filter((l) => parseCoordinates(l.coordinates)).length} parcels plotted</span>
      </div>
      <div ref={containerRef} style={{ height, width: '100%' }} className="z-10" />
    </div>
  );
}
