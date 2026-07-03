import { migrate, seed } from "./migrate.js";

migrate()
  .then(seed)
  .then(() => {
    console.log("Database seed completed.");
    process.exit(0);
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
