require('dotenv').config();
const express = require('express');
const WebSocket = require('ws');
const admin = require('firebase-admin');

// Inicializa Firebase Admin con las credenciales de servicio.
const serviceAccount = require('./serviceAccountKey.json');
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

// Crea la instancia de la base de datos Firestore.
const db = admin.firestore();

const app = express();
const port = process.env.PORT || 3000; 
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN; 

// Sirve los archivos estáticos del cliente.
app.use(express.static('public'));

// Inicia el servidor HTTP.
const server = app.listen(port, () => {
  console.log(`🚀 Servidor corriendo en http://localhost:${port}`);
  if (ALLOWED_ORIGIN) console.log(`🛡️  Solo se aceptan conexiones WS desde: ${ALLOWED_ORIGIN}`);
});

// Crea el servidor WebSocket con validación de origen y token JWT.
const wss = new WebSocket.Server({ 
  server,
  verifyClient: async (info, callback) => {
    const origin = info.origin;

    // Valida que el origen de la petición coincida con el frontend permitido.
    if (origin !== ALLOWED_ORIGIN) {
      console.log(`🔒 Intento de conexión bloqueado desde origen no autorizado: ${origin}`);
      return callback(false, 401, 'No autorizado');
    }

    // Extrae el token de la URL de conexión.
    const url = new URL(info.req.url, `http://${info.req.headers.host}`);
    const token = url.searchParams.get('token');

    // Verifica la existencia del token.
    if (!token) {
        console.log('❌ Conexión rechazada: Falta el token de autenticación.');
        return callback(false, 401, 'Token requerido');
    }

    // Verifica la validez del token mediante Firebase Auth.
    try {
        const decodedToken = await admin.auth().verifyIdToken(token);
        info.req.user = decodedToken; 
        console.log(`✅ Usuario autenticado: ${decodedToken.email}`);
        callback(true);
    } catch (error) {
        console.log('❌ Conexión rechazada: Token inválido o expirado.');
        callback(false, 401, 'Token inválido');
    }
  } 
});

// Almacena las conexiones activas en un conjunto.
const clients = new Set();

wss.on('connection', (ws, req) => {
  clients.add(ws);
  console.log('Cliente conectado. Total:', clients.size);

  ws.on('message', async (data) => {
    try {
      const message = JSON.parse(data);
      
      // Prepara el objeto del mensaje con datos del usuario y marca de tiempo del servidor.
      const chatData = {
          username: message.username,
          email: req.user.email,
          text: message.text,
          timestamp: new Date().toLocaleTimeString(),
          serverTime: admin.firestore.FieldValue.serverTimestamp()
      };

      // Guarda el mensaje de forma asíncrona en la colección de Firestore.
      await db.collection('chats').add(chatData);

      // Reenvía el mensaje a todos los clientes conectados.
      clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({
            username: chatData.username,
            text: chatData.text,
            timestamp: chatData.timestamp
          }));
        }
      });
    } catch (error) {
      console.error('Error procesando o guardando el mensaje:', error);
    }
  });

  ws.on('close', () => {
    // Elimina al cliente del conjunto al desconectarse.
    clients.delete(ws);
    console.log('Cliente desconectado. Total:', clients.size);
  });

  ws.on('error', (error) => {
    // Registra errores y elimina la conexión afectada.
    console.error('Error WebSocket:', error);
    clients.delete(ws);
  });
});