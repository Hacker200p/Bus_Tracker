-- Initialize the bus tracking database
-- This script is automatically run when the PostgreSQL container starts

-- Create tables
CREATE TABLE IF NOT EXISTS routes (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stops (
    id SERIAL PRIMARY KEY,
    route_id INTEGER REFERENCES routes(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    lat DECIMAL(10, 8) NOT NULL,
    lon DECIMAL(11, 8) NOT NULL,
    order_index INTEGER NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('user','owner','admin')),
    contact VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS buses (
    id SERIAL PRIMARY KEY,
    route_id INTEGER REFERENCES routes(id) ON DELETE CASCADE,
    owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    bus_number VARCHAR(50) NOT NULL,
    seat_count INTEGER NOT NULL DEFAULT 40,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS positions (
    id SERIAL PRIMARY KEY,
    bus_id INTEGER REFERENCES buses(id) ON DELETE CASCADE,
    lat DECIMAL(10, 8) NOT NULL,
    lon DECIMAL(11, 8) NOT NULL,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS schedules (
    id SERIAL PRIMARY KEY,
    bus_id INTEGER NOT NULL REFERENCES buses(id) ON DELETE CASCADE,
    route_id INTEGER NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
    departure_time TIMESTAMP NOT NULL,
    arrival_time TIMESTAMP NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','departed','arrived','delayed','cancelled','completed')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS bookings (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    bus_id INTEGER NOT NULL REFERENCES buses(id) ON DELETE CASCADE,
    schedule_id INTEGER NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
    seat_number INTEGER NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'booked' CHECK (status IN ('booked','cancelled','completed','refunded')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(schedule_id, seat_number)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_positions_bus_id ON positions(bus_id);
CREATE INDEX IF NOT EXISTS idx_positions_timestamp ON positions(timestamp);
CREATE INDEX IF NOT EXISTS idx_stops_route_id ON stops(route_id);
CREATE INDEX IF NOT EXISTS idx_buses_route_id ON buses(route_id);
CREATE INDEX IF NOT EXISTS idx_buses_owner_id ON buses(owner_id);
CREATE INDEX IF NOT EXISTS idx_schedules_bus_id ON schedules(bus_id);
CREATE INDEX IF NOT EXISTS idx_schedules_route_id ON schedules(route_id);
CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_schedule_id ON bookings(schedule_id);

-- Insert sample data
INSERT INTO routes (name) VALUES 
('Downtown Loop'),
('University Line'),
('Airport Express')
ON CONFLICT DO NOTHING;

-- Get route IDs for sample data
DO $$
DECLARE
    downtown_id INTEGER;
    university_id INTEGER;
    airport_id INTEGER;
    owner_id_val INTEGER;
BEGIN
    SELECT id INTO downtown_id FROM routes WHERE name = 'Downtown Loop';
    SELECT id INTO university_id FROM routes WHERE name = 'University Line';
    SELECT id INTO airport_id FROM routes WHERE name = 'Airport Express';

    -- Insert stops for Downtown Loop
    INSERT INTO stops (route_id, name, lat, lon, order_index) VALUES
    (downtown_id, 'Central Station', 40.7128, -74.0060, 1),
    (downtown_id, 'City Hall', 40.7130, -74.0050, 2),
    (downtown_id, 'Financial District', 40.7140, -74.0040, 3),
    (downtown_id, 'Waterfront', 40.7150, -74.0030, 4),
    (downtown_id, 'Shopping Center', 40.7160, -74.0020, 5)
    ON CONFLICT DO NOTHING;

    -- Insert stops for University Line
    INSERT INTO stops (route_id, name, lat, lon, order_index) VALUES
    (university_id, 'Campus North', 40.7200, -74.0100, 1),
    (university_id, 'Library', 40.7210, -74.0090, 2),
    (university_id, 'Student Center', 40.7220, -74.0080, 3),
    (university_id, 'Campus South', 40.7230, -74.0070, 4)
    ON CONFLICT DO NOTHING;

    -- Insert stops for Airport Express
    INSERT INTO stops (route_id, name, lat, lon, order_index) VALUES
    (airport_id, 'City Center', 40.7100, -74.0150, 1),
    (airport_id, 'Terminal 1', 40.6900, -74.1800, 2),
    (airport_id, 'Terminal 2', 40.6850, -74.1850, 3)
    ON CONFLICT DO NOTHING;

    -- Insert users
    INSERT INTO users (name, role, contact) VALUES
    ('Alice Rider', 'user', 'alice@example.com'),
    ('Bob Owner', 'owner', 'bob@example.com'),
    ('Admin', 'admin', 'admin@example.com')
    ON CONFLICT DO NOTHING;

    -- Get owner id
    SELECT id INTO owner_id_val FROM users WHERE name = 'Bob Owner' LIMIT 1;

    -- Insert buses with owner and seat_count
    INSERT INTO buses (route_id, owner_id, bus_number, seat_count) VALUES
    (downtown_id, owner_id_val, 'DL-001', 40),
    (downtown_id, owner_id_val, 'DL-002', 40),
    (university_id, owner_id_val, 'UL-001', 40),
    (university_id, owner_id_val, 'UL-002', 40),
    (airport_id, owner_id_val, 'AE-001', 40)
    ON CONFLICT DO NOTHING;

    -- Insert sample schedules
    INSERT INTO schedules (bus_id, route_id, departure_time, arrival_time, status)
    SELECT b.id, b.route_id, NOW() + INTERVAL '1 hour', NOW() + INTERVAL '2 hours', 'scheduled'
    FROM buses b
    ON CONFLICT DO NOTHING;
END $$;
