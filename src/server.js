import express from 'express';
import { getContext } from './controllers/contextController.js';

export function startServer(port = 3000) {
  const app = express();

  app.get('/context', getContext);

  app.listen(port, () => {
    console.log(`Server is running at http://localhost:${port}/context`);
    console.log(`Test with: curl http://localhost:${port}/context?zip=80203`);
  });
}
