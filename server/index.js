import app from "./app.js";
import mongoose from "mongoose";
import { connectDatabase } from "./config/database.js";

const PORT = Number(process.env.PORT || 5001);

async function startServer() {
  try {
    await connectDatabase();

    const server = app.listen(
      PORT,
      process.env.HOST || "127.0.0.1",
      () => {
        console.log(
          `Nuurmart API: http://localhost:${PORT}`
        );
      }
    );

    let stopping = false;

    function shutdown() {
      if (stopping) return;
      stopping = true;

      server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      });

      setTimeout(() => process.exit(1), 10000).unref();
    }

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);

  } catch (error) {
    console.error("Startup failed:", error.name);
    process.exit(1);
  }
}

startServer();
