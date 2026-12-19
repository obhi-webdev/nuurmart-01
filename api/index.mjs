import app from "../server/app.js";

import {
  connectDatabase,
  databaseReady
} from "../server/config/database.js";

let pendingConnection = null;

async function ensureDatabase() {

  if (databaseReady()) return;

  if (!pendingConnection) {

    pendingConnection = connectDatabase()
      .finally(() => {
        pendingConnection = null;
      });
  }

  await pendingConnection;
}

export default async function handler(req, res) {

  try {

    await ensureDatabase();

    return app(req, res);

  } catch {

    if (!res.headersSent) {

      res.statusCode = 503;

      res.setHeader(
        "Content-Type",
        "application/json"
      );

      res.end(JSON.stringify({
        success: false,
        message: "Service temporarily unavailable"
      }));
    }
  }
}
