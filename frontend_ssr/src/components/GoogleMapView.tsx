"use client";

import React, { useState } from 'react';
import {
  APIProvider,
  Map,
  AdvancedMarker,
  Pin,
  InfoWindow,
} from '@vis.gl/react-google-maps';

interface MapMarker {
  id: number;
  position: google.maps.LatLngLiteral;
  title: string;
}

const markersData: MapMarker[] = [
  { id: 1, position: { lat: 50.4501, lng: 30.5234 }, title: 'Київ, Україна' },
  { id: 2, position: { lat: 49.8397, lng: 24.0297 }, title: 'Львів, Україна' },
];

// Центр карти за замовчуванням (Київ)
const defaultCenter: google.maps.LatLngLiteral = { lat: 50.4501, lng: 30.5234 };

export const GoogleMapView: React.FC = () => {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  // Map ID потрібен для AdvancedMarker; DEMO_MAP_ID працює для розробки.
  const mapId = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID';

  const [activeMarkerId, setActiveMarkerId] = useState<number | null>(null);
  const activeMarker = markersData.find((marker) => marker.id === activeMarkerId);

  if (!apiKey) {
    return (
      <div className="alert alert-warning">
        Не налаштовано ключ Google Maps API. Додайте
        <code className="mx-1">NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code>
        у файл <code>.env.local</code> та перезапустіть застосунок.
      </div>
    );
  }

  return (
    <div className="map-container">
      <APIProvider apiKey={apiKey}>
        <Map
          mapId={mapId}
          defaultCenter={defaultCenter}
          defaultZoom={6}
          gestureHandling="greedy"
          disableDefaultUI={false}
          style={{ height: '100%', width: '100%' }}
        >
          {markersData.map((marker) => (
            <AdvancedMarker
              key={marker.id}
              position={marker.position}
              title={marker.title}
              onClick={() => setActiveMarkerId(marker.id)}
            >
              <Pin background="#2e713c" borderColor="#24592f" glyphColor="#ffffff" />
            </AdvancedMarker>
          ))}

          {activeMarker && (
            <InfoWindow
              position={activeMarker.position}
              onCloseClick={() => setActiveMarkerId(null)}
            >
              <strong>{activeMarker.title}</strong> <br />
              Опис вашої кастомної точки.
            </InfoWindow>
          )}
        </Map>
      </APIProvider>
    </div>
  );
};
