import { createGameServer } from './app.js';

const port = process.env.PORT || 3001;
createGameServer().http.listen(port, () => {
  console.log(`Caption the Archive is running at http://localhost:${port}`);
});
