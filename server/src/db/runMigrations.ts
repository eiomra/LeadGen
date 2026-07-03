import { migrate } from "./migrate.js";

migrate()
  .then(() => {
    console.log("Database migrations completed.");
    process.exit(0);
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
