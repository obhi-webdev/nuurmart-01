process.env.NODE_ENV ||= "production";
process.env.NUURMART_SERVE_CLIENT = "true";
process.env.HOST ||= "0.0.0.0";
process.env.PORT ||= "3000";

import("./server/index.js").catch(error => {
  console.error("Application startup failed:", error.name);
  process.exit(1);
});
