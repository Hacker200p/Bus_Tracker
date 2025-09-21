import React from 'react';
import { Marker, Popup } from 'react-leaflet';
import L from 'leaflet';

const StopMarker = ({ stop, onClick }) => {
  const stopIcon = L.divIcon({
    className: 'stop-marker',
    html: '📍',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -12]
  });

  return (
    <Marker
      position={[stop.lat, stop.lon]}
      icon={stopIcon}
      eventHandlers={{
        click: () => onClick(stop)
      }}
    >
      <Popup>
        <div className="p-2">
          <h3 className="font-bold text-lg">{stop.name}</h3>
          <p className="text-sm text-gray-600">Stop #{stop.order_index}</p>
          <p className="text-sm text-gray-600">
            Coordinates: {stop.lat.toFixed(4)}, {stop.lon.toFixed(4)}
          </p>
          <button
            onClick={() => onClick(stop)}
            className="mt-2 px-3 py-1 bg-blue-500 text-white text-sm rounded hover:bg-blue-600"
          >
            Get ETA
          </button>
        </div>
      </Popup>
    </Marker>
  );
};

export default StopMarker;
