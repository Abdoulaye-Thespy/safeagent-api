import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import chatRoutes from './routes/chat.js';

const app = express();
const PORT = process.env.PORT || 3001;

// Middlewares
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Routes
app.use('/api', chatRoutes);

// Route racine
app.get('/', (req, res) => {
  res.json({
    name: 'SafeAgent API',
    version: '1.0.0',
    endpoints: {
      'POST /api/generate': 'Question simple → réponse',
      'POST /api/chat': 'Conversation avec historique',
      'POST /api/chat-stream': 'Conversation avec streaming (temps réel)',
      'GET /api/health': 'Vérification du service',
    },
  });
});

// Gestion des erreurs 404
app.use((req, res) => {
  res.status(404).json({
    error: 'Endpoint non trouvé',
  });
});

// Lancement du serveur
app.listen(PORT, () => {
  console.log(`🚀 SafeAgent API démarrée sur http://localhost:${PORT}`);
  console.log(`📦 Modèle: ${process.env.OLLAMA_MODEL || 'mistral:7b-instruct-v0.3-q4_0'}`);
  console.log(`🔗 Ollama: ${process.env.OLLAMA_URL || 'http://ollama:11434'}`);
});