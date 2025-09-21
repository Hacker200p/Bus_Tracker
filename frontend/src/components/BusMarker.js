import React from 'react';
import { Marker, Popup } from 'react-leaflet';
import L from 'leaflet';

const BusMarker = ({ bus }) => {
  if (!bus.lat || !bus.lon) return null;

  const busIcon = L.divIcon({
    className: 'bus-marker',
    html: '🚌',
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -15]
  });

  const formatTime = (timestamp) => {
    if (!timestamp) return 'Unknown';
    return new Date(timestamp).toLocaleTimeString();
  };

  return (
    <Marker
      position={[bus.lat, bus.lon]}
      icon={busIcon}
    >
      <Popup>
        <div className="p-2">
          <h3 className="font-bold text-lg">{bus.bus_number}</h3>
          <p className="text-sm text-gray-600">Route: {bus.route_name}</p>
          <p className="text-sm text-gray-600">
            Last Update: {formatTime(bus.last_position_time)}
          </p>
          <div className="mt-2">
            <span className="inline-block w-3 h-3 bg-green-500 rounded-full mr-2"></span>
            <span className="text-sm text-green-600">Active</span>
          </div>
        </div>
      </Popup>
    </Marker>
  );
};

export default BusMarker;
