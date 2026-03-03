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
  isConnecting = false;
}

export { mongoose };

