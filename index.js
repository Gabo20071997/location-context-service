import { processLocationContext } from './src/controllers/contextController.js';
import { startServer } from './src/server.js';

async function runCLI() {
  const args = process.argv.slice(2);
  
  if (args[0] === 'server') {
    startServer(3000);
    return;
  }

  // CLI test - parse zip codes from arguments
  const zipCodes = args.join(',').split(',').map(z => z.trim()).filter(Boolean);
  
  try {
    if (zipCodes.length === 0) {
      // Test fallback
      const result = await processLocationContext(null);
      console.log(JSON.stringify(result, null, 2));
    } else if (zipCodes.length === 1) {
      const result = await processLocationContext(zipCodes[0]).catch(err => ({
        status: "error",
        zip: zipCodes[0],
        message: err.message
      }));
      console.log(JSON.stringify(result, null, 2));
    } else {
      const results = await Promise.all(zipCodes.map(z => processLocationContext(z).catch(err => ({
        status: "error",
        zip: z,
        message: err.message
      }))));
      console.log(JSON.stringify(results, null, 2));
    }
  } catch (error) {
    console.error(JSON.stringify({ status: "error", message: error.message }, null, 2));
  }
}

runCLI();
