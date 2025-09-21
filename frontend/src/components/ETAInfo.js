import React from 'react';

const ETAInfo = ({ etaData, selectedStop, onClose }) => {
  const formatETA = (minutes) => {
    if (minutes === 0) return 'Now';
    if (minutes === 1) return '1 minute';
    return `${minutes} minutes`;
  };

  const formatTime = (timestamp) => {
    if (!timestamp) return 'Unknown';
    return new Date(timestamp).toLocaleTimeString();
  };

  return (
    <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
      <div className="flex justify-between items-center mb-2">
        <h4 className="font-bold text-blue-800">ETA for {selectedStop.name}</h4>
        <button
          onClick={onClose}
          className="text-blue-600 hover:text-blue-800 text-lg font-bold"
        >
          ×
        </button>
      </div>
      
      {etaData.eta_data.length === 0 ? (
        <p className="text-gray-600 text-sm">No buses currently on this route</p>
      ) : (
        <div className="space-y-2">
          {etaData.eta_data.map((eta, index) => (
            <div key={eta.bus_id} className="bg-white p-2 rounded border">
              <div className="flex justify-between items-center">
                <span className="font-medium">{eta.bus_number}</span>
                <span className={`px-2 py-1 rounded text-sm font-bold ${
                  eta.eta_minutes === 0 ? 'bg-green-100 text-green-800' :
                  eta.eta_minutes <= 5 ? 'bg-yellow-100 text-yellow-800' :
                  'bg-blue-100 text-blue-800'
                }`}>
                  {formatETA(eta.eta_minutes)}
                </span>
              </div>
              <div className="text-xs text-gray-600 mt-1">
                <p>Stops remaining: {eta.stops_remaining}</p>
                <p>Last update: {formatTime(eta.last_update)}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ETAInfo;
