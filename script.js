let currentUser = null;
let messages = [];
let privateMessages = {};
let accounts = JSON.parse(localStorage.getItem('chat_accounts')) || {};
let friendRequests = JSON.parse(localStorage.getItem('friend_requests')) || [];
let friends = JSON.parse(localStorage.getItem('friends')) || [];
let currentChat = 'general';
let mediaRecorder = null;
let recordingChunks = [];

function showLogin() {
  document.getElementById('loginSection').style.display = 'block';
  document.getElementById('registerSection').style.display = 'none';
  clearErrors();
}

function showRegister() {
  document.getElementById('loginSection').style.display = 'none';
  document.getElementById('registerSection').style.display = 'block';
  clearErrors();
}

function clearErrors() {
  document.getElementById('loginError').style.display = 'none';
  document.getElementById('registerError').style.display = 'none';
}

function showError(elementId, message) {
  const errorEl = document.getElementById(elementId);
  errorEl.textContent = message;
  errorEl.style.display = 'block';
}

function hashPassword(password) {
  let hash = 0;
  for (let i = 0; i < password.length; i++) {
    const char = password.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return hash.toString();
}

function register() {
  const username = document.getElementById('registerUsername').value.trim();
  const password = document.getElementById('registerPassword').value;
  const confirmPassword = document.getElementById('confirmPassword').value;
  
  clearErrors();
  
  if (username.length < 3) {
    showError('registerError', 'El usuario debe tener al menos 3 caracteres');
    return;
  }
  
  if (password.length < 6) {
    showError('registerError', 'La contraseña debe tener al menos 6 caracteres');
    return;
  }
  
  if (password !== confirmPassword) {
    showError('registerError', 'Las contraseñas no coinciden');
    return;
  }
  
  if (accounts[username]) {
    showError('registerError', 'El usuario ya existe');
    return;
  }
  
  accounts[username] = {
    password: hashPassword(password),
    createdAt: Date.now()
  };
  
  localStorage.setItem('chat_accounts', JSON.stringify(accounts));
  
  currentUser = {
    id: Date.now(),
    username: username
  };
  
  startApp();
}

function login() {
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value;
  
  clearErrors();
  
  if (!username || !password) {
    showError('loginError', 'Complete todos los campos');
    return;
  }
  
  if (!accounts[username]) {
    showError('loginError', 'Usuario no encontrado');
    return;
  }
  
  if (accounts[username].password !== hashPassword(password)) {
    showError('loginError', 'Contraseña incorrecta');
    return;
  }
  
  currentUser = {
    id: Date.now(),
    username: username
  };
  
  startApp();
}

function startApp() {
  document.getElementById('loginForm').style.display = 'none';
  document.getElementById('currentUserName').textContent = currentUser.username;
  loadData();
  refreshFriendsList();
  refreshRequestsList();
  renderMessages();
  startSync();
}

// Funciones de pestañas
function showUsersTab() {
  document.querySelectorAll('.tab').forEach(tab => tab.classList.remove('active'));
  event.target.classList.add('active');
  document.getElementById('usersTab').style.display = 'block';
  document.getElementById('friendsTab').style.display = 'none';
  document.getElementById('requestsTab').style.display = 'none';
}

function showFriendsTab() {
  document.querySelectorAll('.tab').forEach(tab => tab.classList.remove('active'));
  event.target.classList.add('active');
  document.getElementById('usersTab').style.display = 'none';
  document.getElementById('friendsTab').style.display = 'block';
  document.getElementById('requestsTab').style.display = 'none';
  refreshFriendsList();
}

function showRequestsTab() {
  document.querySelectorAll('.tab').forEach(tab => tab.classList.remove('active'));
  event.target.classList.add('active');
  document.getElementById('usersTab').style.display = 'none';
  document.getElementById('friendsTab').style.display = 'none';
  document.getElementById('requestsTab').style.display = 'block';
  refreshRequestsList();
}

// Buscar usuarios
function searchUsers() {
  const query = document.getElementById('userSearch').value.trim().toLowerCase();
  const usersList = document.getElementById('usersList');
  usersList.innerHTML = '';
  
  if (query.length < 2) return;
  
  Object.keys(accounts).forEach(username => {
    if (username.toLowerCase().includes(query) && username !== currentUser.username) {
      const userDiv = document.createElement('div');
      userDiv.className = 'user-item';
      
      const relationship = getUserRelationship(username);
      let actionButton = '';
      
      if (relationship === 'none') {
        actionButton = `<button class="btn-add" onclick="sendFriendRequest('${username}')">Agregar</button>`;
      } else if (relationship === 'pending-sent') {
        actionButton = `<button class="btn-pending">Enviado</button>`;
      } else if (relationship === 'pending-received') {
        actionButton = `
          <button class="btn-accept" onclick="acceptFriendRequest('${username}')">Aceptar</button>
          <button class="btn-reject" onclick="rejectFriendRequest('${username}')">Rechazar</button>
        `;
      } else if (relationship === 'friend') {
        actionButton = `<button class="btn-chat" onclick="openPrivateChat('${username}')">Chat</button>`;
      }
      
      userDiv.innerHTML = `
        <div class="user-name">${username}</div>
        <div class="user-actions">${actionButton}</div>
      `;
      
      usersList.appendChild(userDiv);
    }
  });
}

function getUserRelationship(username) {
  if (friends.some(f => f.user1 === currentUser.username && f.user2 === username || 
                         f.user1 === username && f.user2 === currentUser.username)) {
    return 'friend';
  }
  
  const sentRequest = friendRequests.find(r => r.from === currentUser.username && r.to === username);
  if (sentRequest) return 'pending-sent';
  
  const receivedRequest = friendRequests.find(r => r.from === username && r.to === currentUser.username);
  if (receivedRequest) return 'pending-received';
  
  return 'none';
}

function sendFriendRequest(toUsername) {
  friendRequests.push({
    from: currentUser.username,
    to: toUsername,
    timestamp: Date.now()
  });
  
  localStorage.setItem('friend_requests', JSON.stringify(friendRequests));
  searchUsers();
}

function acceptFriendRequest(fromUsername) {
  friends.push({
    user1: currentUser.username,
    user2: fromUsername,
    timestamp: Date.now()
  });
  
  friendRequests = friendRequests.filter(r => !(r.from === fromUsername && r.to === currentUser.username));
  
  localStorage.setItem('friends', JSON.stringify(friends));
  localStorage.setItem('friend_requests', JSON.stringify(friendRequests));
  
  refreshRequestsList();
  refreshFriendsList();
}

function rejectFriendRequest(fromUsername) {
  friendRequests = friendRequests.filter(r => !(r.from === fromUsername && r.to === currentUser.username));
  localStorage.setItem('friend_requests', JSON.stringify(friendRequests));
  refreshRequestsList();
}

function refreshFriendsList() {
  const friendsList = document.getElementById('friendsList');
  friendsList.innerHTML = '';
  
  const userFriends = friends.filter(f => f.user1 === currentUser.username || f.user2 === currentUser.username);
  
  userFriends.forEach(friendship => {
    const friendName = friendship.user1 === currentUser.username ? friendship.user2 : friendship.user1;
    const friendDiv = document.createElement('div');
    friendDiv.className = 'friend-item' + (currentChat === friendName ? ' active' : '');
    
    friendDiv.innerHTML = `
      <div class="user-name">${friendName}</div>
      <div class="friend-actions">
        <button class="btn-chat" onclick="openPrivateChat('${friendName}')">Abrir Chat</button>
      </div>
    `;
    
    friendsList.appendChild(friendDiv);
  });
  
  if (userFriends.length === 0) {
    friendsList.innerHTML = '<div style="padding: 20px; text-align: center; color: #666;">No tienes contactos aún</div>';
  }
}

function refreshRequestsList() {
  const requestsList = document.getElementById('requestsList');
  requestsList.innerHTML = '';
  
  const receivedRequests = friendRequests.filter(r => r.to === currentUser.username);
  
  receivedRequests.forEach(request => {
    const requestDiv = document.createElement('div');
    requestDiv.className = 'user-item';
    
    requestDiv.innerHTML = `
      <div class="user-name">${request.from}</div>
      <div class="user-actions">
        <button class="btn-accept" onclick="acceptFriendRequest('${request.from}')">Aceptar</button>
        <button class="btn-reject" onclick="rejectFriendRequest('${request.from}')">Rechazar</button>
      </div>
    `;
    
    requestsList.appendChild(requestDiv);
  });
  
  if (receivedRequests.length === 0) {
    requestsList.innerHTML = '<div style="padding: 20px; text-align: center; color: #666;">No hay solicitudes pendientes</div>';
  }
}

function openPrivateChat(friendName) {
  currentChat = friendName;
  document.getElementById('chatTitle').textContent = `Chat con ${friendName}`;
  renderMessages();
  refreshFriendsList();
}

// Funciones de mensajería
function sendMessage() {
  if (!currentUser) return;
  
  const input = document.getElementById('messageInput');
  const text = input.value.trim();
  
  if (!text) return;
  
  const message = {
    id: Date.now(),
    from: currentUser.username,
    text: text,
    timestamp: Date.now(),
    type: 'text'
  };
  
  if (currentChat === 'general') {
    messages.push(message);
    localStorage.setItem('chat_messages', JSON.stringify(messages));
  } else {
    const chatKey = getChatKey(currentUser.username, currentChat);
    if (!privateMessages[chatKey]) privateMessages[chatKey] = [];
    privateMessages[chatKey].push(message);
    localStorage.setItem('private_messages', JSON.stringify(privateMessages));
  }
  
  input.value = '';
  renderMessages();
}

function getChatKey(user1, user2) {
  return [user1, user2].sort().join('_');
}

// Funciones multimedia
function selectImage() {
  document.getElementById('imageInput').click();
}

function handleImageSelect() {
  const file = document.getElementById('imageInput').files[0];
  if (!file) return;
  
  const reader = new FileReader();
  reader.onload = function(e) {
    const message = {
      id: Date.now(),
      from: currentUser.username,
      content: e.target.result,
      timestamp: Date.now(),
      type: 'image'
    };
    
    if (currentChat === 'general') {
      messages.push(message);
      localStorage.setItem('chat_messages', JSON.stringify(messages));
    } else {
      const chatKey = getChatKey(currentUser.username, currentChat);
      if (!privateMessages[chatKey]) privateMessages[chatKey] = [];
      privateMessages[chatKey].push(message);
      localStorage.setItem('private_messages', JSON.stringify(privateMessages));
    }
    
    renderMessages();
  };
  
  reader.readAsDataURL(file);
}

function toggleRecording() {
  const voiceBtn = document.getElementById('voiceBtn');
  
  if (mediaRecorder && mediaRecorder.state === 'recording') {
    mediaRecorder.stop();
    voiceBtn.textContent = '🎤';
    voiceBtn.classList.remove('recording');
  } else {
    startRecording();
  }
}

function startRecording() {
  navigator.mediaDevices.getUserMedia({ audio: true })
    .then(stream => {
      mediaRecorder = new MediaRecorder(stream);
      recordingChunks = [];
      
      mediaRecorder.ondataavailable = event => {
        if (event.data.size > 0) {
          recordingChunks.push(event.data);
        }
      };
      
      mediaRecorder.onstop = () => {
        const blob = new Blob(recordingChunks, { type: 'audio/wav' });
        const reader = new FileReader();
        reader.onload = function(e) {
          const message = {
            id: Date.now(),
            from: currentUser.username,
            content: e.target.result,
            timestamp: Date.now(),
            type: 'audio'
          };
          
          if (currentChat === 'general') {
            messages.push(message);
            localStorage.setItem('chat_messages', JSON.stringify(messages));
          } else {
            const chatKey = getChatKey(currentUser.username, currentChat);
            if (!privateMessages[chatKey]) privateMessages[chatKey] = [];
            privateMessages[chatKey].push(message);
            localStorage.setItem('private_messages', JSON.stringify(privateMessages));
          }
          
          renderMessages();
        };
        reader.readAsDataURL(blob);
        
        stream.getTracks().forEach(track => track.stop());
      };
      
      mediaRecorder.start();
      const voiceBtn = document.getElementById('voiceBtn');
      voiceBtn.textContent = '⏹️';
      voiceBtn.classList.add('recording');
    })
    .catch(error => {
      console.error('Error accessing microphone:', error);
      alert('No se pudo acceder al micrófono');
    });
}

function renderMessages() {
  const container = document.getElementById('chatMessages');
  container.innerHTML = '';
  
  let messagesToShow = [];
  
  if (currentChat === 'general') {
    messagesToShow = messages;
  } else {
    const chatKey = getChatKey(currentUser.username, currentChat);
    messagesToShow = privateMessages[chatKey] || [];
  }
  
  messagesToShow.forEach(msg => {
    const div = document.createElement('div');
    div.className = 'message';
    
    let content = '';
    if (msg.type === 'image') {
      content = `<img src="${msg.content}" alt="Imagen" class="message-image">`;
    } else if (msg.type === 'audio') {
      content = `<audio controls class="message-audio"><source src="${msg.content}" type="audio/wav"></audio>`;
    } else {
      content = `<div class="message-content">${msg.text}</div>`;
    }
    
    const timestamp = new Date(msg.timestamp).toLocaleTimeString();
    
    div.innerHTML = `
      <div class="message-header">${msg.from} - ${timestamp}</div>
      ${content}
    `;
    
    container.appendChild(div);
  });
  
  container.scrollTop = container.scrollHeight;
}

function loadData() {
  const messagesData = localStorage.getItem('chat_messages');
  if (messagesData) {
    messages = JSON.parse(messagesData);
  }
  
  const privateData = localStorage.getItem('private_messages');
  if (privateData) {
    privateMessages = JSON.parse(privateData);
  }
  
  const friendsData = localStorage.getItem('friends');
  if (friendsData) {
    friends = JSON.parse(friendsData);
  }
  
  const requestsData = localStorage.getItem('friend_requests');
  if (requestsData) {
    friendRequests = JSON.parse(requestsData);
  }
}

function startSync() {
  setInterval(() => {
    loadData();
    renderMessages();
    refreshFriendsList();
    refreshRequestsList();
  }, 3000);
}

// Event listeners
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('messageInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      sendMessage();
    }
  });
  
  document.getElementById('loginPassword').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      login();
    }
  });
  
  document.getElementById('confirmPassword').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      register();
    }
  });
});