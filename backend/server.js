
const express = require("express");
const cors = require("cors");
const mysql = require("mysql2/promise");

const PORT = process.env.PORT || 3000;

const dbConfig = {
  host: process.env.DB_HOST || "mariadb",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || "inventory",
  waitForConnections: true,
  connectionLimit: 10,
};

const app = express();

app.use(cors());
app.use(express.json());

let pool;
let dbReady = false;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Initialize database with retry mechanism
async function initDb(retries = 30, delayMs = 5000) {
  pool = mysql.createPool(dbConfig);

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS items (
          id INT AUTO_INCREMENT PRIMARY KEY,
          name VARCHAR(100) NOT NULL,
          quantity INT NOT NULL DEFAULT 0,
          unit VARCHAR(20) NOT NULL DEFAULT 'pcs',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);

      dbReady = true;

      console.log("Connected to MariaDB and ensured schema exists");
      return;

    } catch (err) {
      console.error(
        `DB not ready (attempt ${attempt}/${retries}): ${err.message}`
      );

      if (attempt < retries) {
        await sleep(delayMs);
      }
    }
  }

  console.error("Could not connect to the database. Exiting.");

  await pool.end().catch(() => {});
  process.exit(1);
}

// Liveness: application process is running
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// Readiness: database is reachable
app.get("/api/ready", async (req, res) => {
  if (!dbReady || !pool) {
    return res.status(503).json({ status: "not ready" });
  }

  try {
    await pool.query("SELECT 1");
    res.json({ status: "ready" });
  } catch (err) {
    console.error("Readiness check failed:", err.message);
    res.status(503).json({ status: "not ready" });
  }
});

// Get all items
app.get("/api/items", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT * FROM items ORDER BY id DESC"
    );

    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch items" });
  }
});

// Add item
app.post("/api/items", async (req, res) => {
  const { name, quantity = 0, unit = "pcs" } = req.body;

  if (!name) {
    return res.status(400).json({ error: "name is required" });
  }

  try {
    const [result] = await pool.query(
      "INSERT INTO items (name, quantity, unit) VALUES (?, ?, ?)",
      [name, quantity, unit]
    );

    res.status(201).json({
      id: result.insertId,
      name,
      quantity,
      unit,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to add item" });
  }
});

// Update item
app.put("/api/items/:id", async (req, res) => {
  const { name, quantity, unit } = req.body;

  try {
    const [result] = await pool.query(
      "UPDATE items SET name = ?, quantity = ?, unit = ? WHERE id = ?",
      [name, quantity, unit, req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Not found" });
    }

    res.json({
      id: Number(req.params.id),
      name,
      quantity,
      unit,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update item" });
  }
});

// Delete item
app.delete("/api/items/:id", async (req, res) => {
  try {
    const [result] = await pool.query(
      "DELETE FROM items WHERE id = ?",
      [req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Not found" });
    }

    res.status(204).end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete item" });
  }
});

// Start HTTP server first
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Backend listening on port ${PORT}`);
});

// Initialize database after starting HTTP server
initDb().catch((err) => {
  console.error("Database initialization failed:", err);
  process.exit(1);
});
