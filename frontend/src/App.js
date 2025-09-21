import React, { useEffect, useState } from 'react';
import Map from './components/Map';
import { healthAPI } from './services/api';
import socketService from './services/socket';

function App() {
  const [connectionStatus, setConnectionStatus] = useState('checking');
  const [lastUpdate, setLastUpdate] = useState(null);

  useEffect(() => {
    // Check backend health
    const checkHealth = async () => {
      try {
        await healthAPI.check();
        setConnectionStatus('connected');
      } catch (error) {
        console.error('Backend health check failed:', error);
        setConnectionStatus('disconnected');
      }
    };

    checkHealth();

    // Set up socket connection status monitoring
    socketService.onConnect(() => {
      setConnectionStatus('connected');
    });

    socketService.onDisconnect(() => {
      setConnectionStatus('disconnected');
    });

    // Monitor for bus updates
    socketService.onBusPositionUpdate(() => {
      setLastUpdate(new Date().toLocaleTimeString());
    });

    return () => {
      socketService.disconnect();
    };
  }, []);

  const getStatusColor = () => {
    switch (connectionStatus) {
      case 'connected': return 'bg-green-500';
      case 'disconnected': return 'bg-red-500';
      default: return 'bg-yellow-500';
    }
  };

  const getStatusText = () => {
    switch (connectionStatus) {
      case 'connected': return 'Connected';
      case 'disconnected': return 'Disconnected';
      default: return 'Connecting...';
    }
  };

  return (
    <div className="App">
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-[1000] bg-white shadow-md">
        <div className="flex justify-between items-center p-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">🚌 Real-Time Bus Tracking</h1>
            <p className="text-sm text-gray-600">Live bus positions and arrival times</p>
          </div>
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <div className={`w-3 h-3 rounded-full ${getStatusColor()}`}></div>
              <span className="text-sm font-medium">{getStatusText()}</span>
            </div>
            {lastUpdate && (
              <div className="text-xs text-gray-500">
                Last update: {lastUpdate}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Map */}
      <div className="pt-20">
        <Map />
      </div>

      {/* Footer */}
      <div className="absolute bottom-0 left-0 right-0 z-[1000] bg-white border-t">
        <div className="p-3 text-center">
          <p className="text-sm text-gray-600">
            Select a route from the dropdown to view stops and buses. Click on stops to see ETA information.
          </p>
        </div>
      </div>
    </div>
  );
}

export default App;
