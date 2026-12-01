import { defineConfig, loadEnv, Plugin } from 'vite';

function localApiPlugin(): Plugin {
  return {
    name: 'local-api-middleware',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      for (const [key, value] of Object.entries(env)) {
        if (process.env[key] === undefined) {
          process.env[key] = value;
        }
      }

      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split('?')[0];
        if (!url || !url.startsWith('/api/')) {
          return next();
        }

        try {
          const handlers = await server.ssrLoadModule('/api/_lib/handlers.ts');
          if (url === '/api/stats') {
            await handlers.handleStats(req, res);
            return;
          }
          if (url === '/api/stats/visit') {
            await handlers.handleStatsVisit(req, res);
            return;
          }
          if (url === '/api/feedback') {
            await handlers.handleFeedback(req, res);
            return;
          }
          if (url === '/api/feedback/upvote') {
            await handlers.handleFeedbackUpvote(req, res);
            return;
          }
        } catch (err) {
          console.error('Local API middleware error:', err);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Internal dev API error' }));
          return;
        }

        return next();
      });
    },
  };
}

export default defineConfig({
  plugins: [localApiPlugin()],
});
