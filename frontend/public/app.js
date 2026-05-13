// Importamos Firebase directamente desde el CDN oficial (Versión 10)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { 
    getAuth, 
    signInWithEmailAndPassword, 
    createUserWithEmailAndPassword 
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";

// 
const firebaseConfig = {
  apiKey: "AIzaSyBviLAu92viCb04gm5rPCJObeBotAO2E0g",
  authDomain: "labwebav-chat.firebaseapp.com",
  projectId: "labwebav-chat",
  storageBucket: "labwebav-chat.firebasestorage.app",
  messagingSenderId: "563707751501",
  appId: "1:563707751501:web:4cd8f21edfe977666ac004",
  measurementId: "G-6K907KK98Y"
};

// Inicializamos Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);


// Variables globales
let ws;
let currentUsername = '';

// Elementos del DOM (Asegúrate de agregar los nuevos inputs)
const emailInput = document.getElementById('emailInput');
const passwordInput = document.getElementById('passwordInput');
const loginBtn = document.getElementById('loginBtn');
const registerBtn = document.getElementById('registerBtn');
// ... mantén el resto de tus constantes del DOM aquí ...

// --- 1. LÓGICA DE REGISTRO E INICIO DE SESIÓN ---

// Registrar un nuevo usuario
registerBtn.addEventListener('click', async () => {
    try {
        const userCredential = await createUserWithEmailAndPassword(auth, emailInput.value, passwordInput.value);
        ingresarAlChat(userCredential.user);
    } catch (error) {
        alert("Error al registrar: " + error.message);
    }
});

// Iniciar sesión con un usuario existente
loginBtn.addEventListener('click', async () => {
    try {
        const userCredential = await signInWithEmailAndPassword(auth, emailInput.value, passwordInput.value);
        ingresarAlChat(userCredential.user);
    } catch (error) {
        alert("Error al iniciar sesión: " + error.message);
    }
});

// Función centralizada para manejar el ingreso exitoso
async function ingresarAlChat(user) {
    // Tomamos la parte antes del '@' como nombre de usuario
    currentUsername = user.email.split('@')[0]; 
    
    // Obtenemos el Token JWT de Firebase
    const idToken = await user.getIdToken();
    console.log("Token obtenido (No compartir):", idToken);

    // Cambiamos de pantalla
    document.getElementById('login-screen').classList.add('d-none');
    document.getElementById('chat-screen').classList.remove('d-none');
    
    // Conectamos enviando el token en la URL
    connectWebSocket(idToken);
}

// --- 2. LÓGICA DE WEBSOCKET ---

function connectWebSocket(token) {
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    
    // Le pasamos el token al servidor backend a través de la query string
    ws = new WebSocket(`${protocol}//${location.hostname}:3000?token=${token}`);

    ws.onopen = () => {
        document.getElementById('status').textContent = 'Conectado';
        document.getElementById('status').classList.replace('bg-danger', 'bg-success');
        document.getElementById('messageInput').disabled = false;
        document.getElementById('sendBtn').disabled = false;
    };

    ws.onmessage = (event) => {
        try {
            const msg = JSON.parse(event.data);
            displayMessage(msg.username, msg.text, msg.timestamp); // Tu función actual
        } catch (e) {
            console.error("Error al procesar el mensaje", e);
        }
    };

    ws.onclose = () => {
        document.getElementById('status').textContent = 'Desconectado';
        document.getElementById('status').classList.replace('bg-success', 'bg-danger');
        document.getElementById('messageInput').disabled = true;
        document.getElementById('sendBtn').disabled = true;
    };
}

// 3. Enviar Mensaje
chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = messageInput.value.trim();
    
    if (text && ws && ws.readyState === WebSocket.OPEN) {
        const messageObj = {
            username: currentUsername,
            text: text,
            timestamp: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})
        };
        
        ws.send(JSON.stringify(messageObj));
        messageInput.value = '';
    }
});

// 4. Mostrar Mensajes en Pantalla
function displayMessage(user, text, time) {
    const isMe = user === currentUsername;
    
    // Contenedor principal flex
    const wrapper = document.createElement('div');
    // NOTA: Si necesitas que tus mensajes vayan a la izquierda estrictamente, invierte estas clases
    wrapper.className = `message-container ${isMe ? 'message-sent' : 'message-received'}`;
    
    // Burbuja de mensaje
    const bubble = document.createElement('div');
    bubble.className = 'message-bubble shadow-sm';
    
    // Nombre del usuario (solo lo mostramos si es de otra persona o si quieres verlo siempre)
    if (!isMe) {
        const nameLabel = document.createElement('div');
        nameLabel.className = 'username-label';
        nameLabel.textContent = user;
        bubble.appendChild(nameLabel);
    }
    
    // Texto del mensaje
    const textSpan = document.createElement('span');
    textSpan.textContent = text;
    
    // Hora
    const timeSpan = document.createElement('small');
    timeSpan.className = 'd-block text-end mt-1';
    timeSpan.style.fontSize = '0.65rem';
    timeSpan.style.opacity = '0.7';
    timeSpan.textContent = time || '';

    bubble.appendChild(textSpan);
    bubble.appendChild(timeSpan);
    wrapper.appendChild(bubble);
    
    messagesContainer.appendChild(wrapper);
    
    // Auto-scroll hacia el último mensaje
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// 5. Toggle de Tema (Modo Claro/Oscuro)
themeToggle.addEventListener('click', () => {
    document.body.classList.toggle('light-mode');
    document.body.classList.toggle('dark-mode');
    
    const isLight = document.body.classList.contains('light-mode');
    themeToggle.innerHTML = isLight ? '<i class="fas fa-moon"></i> Modo Oscuro' : '<i class="fas fa-sun"></i> Modo Claro';
    
    // Cambiar las clases del botón outline
    if (isLight) {
        themeToggle.classList.replace('btn-outline-light', 'btn-outline-dark');
    } else {
        themeToggle.classList.replace('btn-outline-dark', 'btn-outline-light');
    }
});