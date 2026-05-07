"use client";

import { Map, Marker, ZoomControl } from "pigeon-maps";

export type BillboardMapMarker = {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
};

type Props = {
  markers: BillboardMapMarker[];
  activeMarkerId?: string;
  onMarkerSelect?: (id: string) => void;
  height: number;
};

export default function BillboardMapCanvas({ markers, activeMarkerId, onMarkerSelect, height }: Props) {
  if (markers.length === 0) {
    return null;
  }

  const activeMarker = markers.find((marker) => marker.id === activeMarkerId) ?? markers[0];
  const defaultZoom = markers.length === 1 ? 14 : 6;

  return (
    <Map
      key={activeMarker.id}
      defaultCenter={[activeMarker.latitude, activeMarker.longitude]}
      defaultZoom={defaultZoom}
      minZoom={5}
      maxZoom={18}
      height={height}
      attribution={false}
    >
      {markers.map((marker) => (
        <Marker
          key={marker.id}
          anchor={[marker.latitude, marker.longitude]}
          color={marker.id === activeMarker.id ? "#f57c00" : "#1976d2"}
          width={44}
          onClick={() => onMarkerSelect?.(marker.id)}
        />
      ))}
      <ZoomControl />
    </Map>
  );
}
