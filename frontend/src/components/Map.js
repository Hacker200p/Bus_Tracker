import React, { useEffect, useState, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { routesAPI, busesAPI, etaAPI } from '../services/api';
import socketService from '../services/socket';
import BusMarker from './BusMarker';
import StopMarker from './StopMarker';
import ETAInfo from './ETAInfo';

// Fix for default markers in react-leaflet
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: require('leaflet/dist/images/marker-icon-2x.png'),
  iconUrl: require('leaflet/dist/images/marker-icon.png'),
  shadowUrl: require('leaflet/dist/images/marker-shadow.png'),
});

function MapUpdater({ buses, onBusUpdate, setStops, stops }) {
  const map = useMap();
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [routes, setRoutes] = useState([]);
  const [selectedStop, setSelectedStop] = useState(null);
  const [etaData, setEtaData] = useState(null);

  useEffect(() => {
    // Load routes on component mount
    const loadRoutes = async () => {
      try {
        const response = await routesAPI.getAll();
        setRoutes(response.data);
      } catch (error) {
        console.error('Error loading routes:', error);
      }
    };
    loadRoutes();
  }, []);

  useEffect(() => {
    // Connect to socket for real-time updates
    socketService.connect();
    socketService.onBusPositionUpdate((data) => {
      onBusUpdate(data);
    });

    return () => {
      socketService.offBusPositionUpdate();
    };
  }, [onBusUpdate]);

  const handleRouteSelect = async (routeId) => {
    try {
      const response = await routesAPI.getById(routeId);
      const routeData = response.data;
      setSelectedRoute(routeData.route);
      setStops(routeData.stops);
      
      // Join socket room for this route
      socketService.joinRoute(routeId);
      
      // Fit map to route bounds
      if (routeData.stops.length > 0) {
        const bounds = routeData.stops.map(stop => [stop.lat, stop.lon]);
        map.fitBounds(bounds, { padding: [20, 20] });
      }
    } catch (error) {
      console.error('Error loading route:', error);
    }
  };

  const handleStopClick = async (stop) => {
    try {
      const response = await etaAPI.getStopETA(stop.id);
      setEtaData(response.data);
      setSelectedStop(stop);
    } catch (error) {
      console.error('Error fetching ETA:', error);
    }
  };

  const routeOptions = routes.map(route => (
    <option key={route.id} value={route.id}>
      {route.name} ({route.stop_count} stops, {route.bus_count} buses)
    </option>
  ));

  return (
    <div className="absolute top-4 left-4 z-[1000] bg-white p-4 rounded-lg shadow-lg max-w-sm">
      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Select Route:
        </label>
        <select
          className="w-full p-2 border border-gray-300 rounded-md"
          onChange={(e) => handleRouteSelect(e.target.value)}
          value={selectedRoute?.id || ''}
        >
          <option value="">Choose a route...</option>
          {routeOptions}
        </select>
      </div>
      
      {selectedRoute && (
        <div className="text-sm text-gray-600">
          <p><strong>Route:</strong> {selectedRoute.name}</p>
          <p><strong>Stops:</strong> {stops.length}</p>
        </div>
      )}

      {etaData && selectedStop && (
        <ETAInfo etaData={etaData} selectedStop={selectedStop} onClose={() => setEtaData(null)} />
      )}
    </div>
  );
}

function Map() {
  const [buses, setBuses] = useState([]);
  const [stops, setStops] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadBuses = async () => {
      try {
        const response = await busesAPI.getAll();
        setBuses(response.data);
        setLoading(false);
      } catch (error) {
        console.error('Error loading buses:', error);
        setLoading(false);
      }
    };

    loadBuses();
  }, []);

  const handleBusUpdate = (updateData) => {
    setBuses(prevBuses => {
      const updatedBuses = [...prevBuses];
      const busIndex = updatedBuses.findIndex(bus => bus.id === updateData.bus_id);
      
      if (busIndex !== -1) {
        updatedBuses[busIndex] = {
          ...updatedBuses[busIndex],
          lat: updateData.lat,
          lon: updateData.lon,
          last_position_time: updateData.timestamp
        };
      }
      
      return updatedBuses;
    });
  };

  const handleStopClick = async (stop) => {
    try {
      const response = await etaAPI.getStopETA(stop.id);
      // Handle ETA data display (could be passed to a modal or sidebar)
      console.log('ETA for stop:', stop.name, response.data);
    } catch (error) {
      console.error('Error fetching ETA:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="spinner"></div>
        <span className="ml-2">Loading map...</span>
      </div>
    );
  }

  return (
    <div className="relative h-screen">
      <MapContainer
        center={[40.7128, -74.0060]}
        zoom={13}
        style={{ height: '100vh', width: '100%' }}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        
        <MapUpdater buses={buses} onBusUpdate={handleBusUpdate} setStops={setStops} stops={stops} />
        
        {/* Render buses */}
        {buses.map(bus => (
          <BusMarker key={bus.id} bus={bus} />
        ))}
        
        {/* Render stops for selected route */}
        {stops.map(stop => (
          <StopMarker key={stop.id} stop={stop} onClick={handleStopClick} />
        ))}
      </MapContainer>
    </div>
  );
}

export default Map;
