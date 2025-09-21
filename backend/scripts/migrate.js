const pool = require('../config/database');

const createTables = async () => {
  try {
    // Create routes table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS routes (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create stops table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS stops (
        id SERIAL PRIMARY KEY,
        route_id INTEGER REFERENCES routes(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        lat DECIMAL(10, 8) NOT NULL,
        lon DECIMAL(11, 8) NOT NULL,
        order_index INTEGER NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create buses table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS buses (
        id SERIAL PRIMARY KEY,
        route_id INTEGER REFERENCES routes(id) ON DELETE CASCADE,
        bus_number VARCHAR(50) NOT NULL,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create positions table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS positions (
        id SERIAL PRIMARY KEY,
        bus_id INTEGER REFERENCES buses(id) ON DELETE CASCADE,
        lat DECIMAL(10, 8) NOT NULL,
        lon DECIMAL(11, 8) NOT NULL,
        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    console.log('Database tables created successfully');

    // Insert sample data
    await insertSampleData();

  } catch (error) {
    console.error('Migration error:', error);
  } finally {
    await pool.end();
  }
};

const insertSampleData = async () => {
  try {
    // Insert sample routes
    const routeResult = await pool.query(`
      INSERT INTO routes (name) VALUES 
      ('Downtown Loop'),
      ('University Line'),
      ('Airport Express')
      ON CONFLICT DO NOTHING
    `);

    // Get route IDs
    const routes = await pool.query('SELECT id, name FROM routes');
    const routeMap = {};
    routes.rows.forEach(route => {
      routeMap[route.name] = route.id;
    });

    // Insert sample stops for Downtown Loop
    await pool.query(`
      INSERT INTO stops (route_id, name, lat, lon, order_index) VALUES
      (${routeMap['Downtown Loop']}, 'Central Station', 40.7128, -74.0060, 1),
      (${routeMap['Downtown Loop']}, 'City Hall', 40.7130, -74.0050, 2),
      (${routeMap['Downtown Loop']}, 'Financial District', 40.7140, -74.0040, 3),
      (${routeMap['Downtown Loop']}, 'Waterfront', 40.7150, -74.0030, 4),
      (${routeMap['Downtown Loop']}, 'Shopping Center', 40.7160, -74.0020, 5)
      ON CONFLICT DO NOTHING
    `);

    // Insert sample stops for University Line
    await pool.query(`
      INSERT INTO stops (route_id, name, lat, lon, order_index) VALUES
      (${routeMap['University Line']}, 'Campus North', 40.7200, -74.0100, 1),
      (${routeMap['University Line']}, 'Library', 40.7210, -74.0090, 2),
      (${routeMap['University Line']}, 'Student Center', 40.7220, -74.0080, 3),
      (${routeMap['University Line']}, 'Campus South', 40.7230, -74.0070, 4)
      ON CONFLICT DO NOTHING
    `);

    // Insert sample buses
    await pool.query(`
      INSERT INTO buses (route_id, bus_number) VALUES
      (${routeMap['Downtown Loop']}, 'DL-001'),
      (${routeMap['Downtown Loop']}, 'DL-002'),
      (${routeMap['University Line']}, 'UL-001'),
      (${routeMap['University Line']}, 'UL-002'),
      (${routeMap['Airport Express']}, 'AE-001')
      ON CONFLICT DO NOTHING
    `);

    console.log('Sample data inserted successfully');
  } catch (error) {
    console.error('Sample data insertion error:', error);
  }
};

createTables();
