import mongoose from 'mongoose';

let isConnecting = false;

export async function connectMongo() {
  if (mongoose.connection.readyState === 1) return;
  if (isConnecting) {
    // Attendre que la connexion en cours se termine
    await new Promise((resolve) => {
      const check = () => {
        if (mongoose.connection.readyState === 1) resolve();
        else setTimeout(check, 50);
      };
      check();
    });
    return;
  }
  isConnecting = true;
  const uri = process.env.MONGO_URL || 'mongodb://127.0.0.1:27017/zerostrike';
  await mongoose.connect(uri, { dbName: 'zerostrike' });
  // #region agent log
  fetch('http://127.0.0.1:7537/ingest/1c900405-0250-4c6a-b14d-5e00d02662f4', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Debug-Session-Id': '862d81'
    },
    body: JSON.stringify({
      sessionId: '862d81',
      runId: 'initial',
      hypothesisId: 'H1',
      location: 'server/database/mongo.js:20',
      message: 'mongo_connected',
      data: {
        uriKind: uri.startsWith('mongodb+srv') ? 'atlas' : 'local',
        readyState: mongoose.connection.readyState
      },
      timestamp: Date.now()
    })
  }).catch(() => {});
  // #endregion
  isConnecting = false;
}

export { mongoose };

