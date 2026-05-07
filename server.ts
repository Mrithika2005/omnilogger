import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './src/lib/firebase';

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route for universal logging (Python, Ruby, Go, etc.)
  app.post("/api/logs", async (req, res) => {
    try {
      const { projectId, layer, level, message, metadata, source } = req.body;
      
      if (!projectId || !message) {
        return res.status(400).json({ error: "Missing required fields: projectId, message" });
      }

      await addDoc(collection(db, 'logs'), {
        projectId,
        layer: layer || 'unknown',
        level: level || 'info',
        message,
        metadata: metadata || {},
        source: source || 'api-bridge',
        timestamp: serverTimestamp()
      });

      res.status(201).json({ status: "ok" });
    } catch (err: any) {
      console.error("API Logging Error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Omnilog Server running on http://localhost:${PORT}`);
  });
}

startServer();
