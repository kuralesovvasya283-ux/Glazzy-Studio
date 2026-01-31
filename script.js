import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore, collection, addDoc, getDocs, query, orderBy, doc, updateDoc, onSnapshot, deleteDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

// --- КОНФИГУРАЦИЯ ---
const firebaseConfig = {
  apiKey: "AIzaSyBphJardoC-hBf25uSIy-cQW2JJXmIjP6U",
  authDomain: "glazzy-studio.firebaseapp.com",
  projectId: "glazzy-studio",
  storageBucket: "glazzy-studio.firebasestorage.app",
  messagingSenderId: "241571143223",
  appId: "1:241571143223:web:352a7d3d2dec78623169b2",
  measurementId: "G-D327H32EMD"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// ТВОЙ UID (Замени на свой из Firebase Authentication)
const ADMIN_UID = "ВСТАВЬ_СЮДА_СВОЙ_UID";

let posts = [];
let currentFireId = null;

// --- АВТОРИЗАЦИЯ И КОНТРОЛЬ ДОСТУПА ---
onAuthStateChanged(auth, (user) => {
    const fab = document.querySelector('.fab-add');
    const delBtn = document.querySelector('.del-btn');
    
    if (user && user.uid === ADMIN_UID) {
        if(fab) fab.style.display = 'flex';
        if(delBtn) delBtn.style.display = 'block';
        console.log("Доступ разрешен: Ростислав в системе.");
    } else {
        if(fab) fab.style.display = 'none';
        if(delBtn) delBtn.style.display = 'none';
        console.log("Гостевой режим.");
    }
});

window.loginAdmin = async () => {
    const email = prompt("Введите почту администратора:");
    const pass = prompt("Введите пароль:");
    try {
        await signInWithEmailAndPassword(auth, email, pass);
        alert("Привет, мастер!");
    } catch (e) {
        alert("Ошибка доступа. $U=ma^2$ — энергия не совпала.");
    }
};

window.logoutAdmin = () => signOut(auth);

// --- ЗАГРУЗКА ДАННЫХ ---
function initApp() {
    const q = query(collection(db, "posts"), orderBy("createdAt", "desc"));
    onSnapshot(q, (snapshot) => {
        posts = snapshot.docs.map(doc => ({ fireId: doc.id, ...doc.data() }));
        
        // Автоматический рендер текущей вкладки
        const activeBtn = document.querySelector('.filter-btn.active');
        const currentType = activeBtn ? activeBtn.getAttribute('onclick').match(/'([^']+)'/)[1] : 'all';
        renderView(currentType);
    });
}

function renderView(type) {
    const hero = document.getElementById('heroSection');
    const container = document.getElementById('mainContainer');
    
    if (type === 'all') {
        hero.style.display = 'block';
        container.style.display = 'none';
    } else {
        hero.style.display = 'none';
        container.style.display = 'grid';
        renderPosts(type);
    }
}

// --- НАВИГАЦИЯ ---
window.filterSelection = function(type) {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    if(event && event.target) event.target.classList.add('active');
    renderView(type);
};

// --- ПОСТЫ ---
function renderPosts(type) {
    const container = document.getElementById('mainContainer');
    const filtered = posts.filter(p => p.type === type);
    
    container.innerHTML = filtered.map(p => `
        <div class="news-card glass" onclick="openPost('${p.fireId}')">
            <img src="${p.img}" class="card-bg">
            <div style="position:relative; z-index:2;">
                <span class="badge" style="background:${p.color || 'var(--accent)'}">${p.type}</span>
                <h3>${p.title}</h3>
            </div>
        </div>
    `).join('');
}

window.openPost = function(fireId) {
    currentFireId = fireId;
    const p = posts.find(x => x.fireId === fireId);
    if(!p) return;

    document.getElementById('fullPostImg').src = p.img;
    document.getElementById('fullPostTitle').innerText = p.title;
    document.getElementById('fullPostDesc').innerText = p.desc;
    document.getElementById('likeCount').innerText = p.likes || 0;
    document.getElementById('dislikeCount').innerText = p.dislikes || 0;
    document.getElementById('fullPostView').style.display = 'block';
    
    renderComments();
};

window.addNewPost = async function() {
    const title = document.getElementById('postTitle').value;
    const img = document.getElementById('postImg').value;
    const type = document.getElementById('postType').value;
    const desc = document.getElementById('postDesc').value;
    const color = document.getElementById('postColor').value;

    if(!title || !img) return alert("Заполни данные!");

    try {
        await addDoc(collection(db, "posts"), {
            title, img, type, desc, color,
            likes: 0, dislikes: 0, comments: [],
            createdAt: Date.now()
        });
        toggleModal();
        // Очистка полей
        ['postTitle', 'postImg', 'postDesc'].forEach(id => document.getElementById(id).value = '');
    } catch (e) {
        alert("Нет прав на запись! Залогиньтесь через loginAdmin()");
    }
};

window.deletePost = async function() {
    if(!confirm('Удалить этот шедевр?')) return;
    try {
        await deleteDoc(doc(db, "posts", currentFireId));
        closeFullPost();
    } catch (e) {
        alert("Удалять может только Ростислав!");
    }
};

// --- ЛАЙКИ И КОММЕНТЫ ---
window.rate = async function(v) {
    const p = posts.find(x => x.fireId === currentFireId);
    const postRef = doc(db, "posts", currentFireId);
    if (v === 1) await updateDoc(postRef, { likes: (p.likes || 0) + 1 });
    else await updateDoc(postRef, { dislikes: (p.dislikes || 0) + 1 });
};

window.addComment = async function(parentId = null) {
    const inputId = parentId ? `replyInput-${parentId}` : 'commInput';
    const val = document.getElementById(inputId).value.trim();
    if(!val) return;

    const p = posts.find(x => x.fireId === currentFireId);
    const newComms = [...(p.comments || []), { id: Date.now(), text: val, parentId, likes: 0 }];
    
    await updateDoc(doc(db, "posts", currentFireId), { comments: newComms });
    document.getElementById(inputId).value = '';
};

function renderComments() {
    const p = posts.find(x => x.fireId === currentFireId);
    const list = document.getElementById('commentsList');
    const comms = p.comments || [];

    if (comms.length === 0) {
        list.innerHTML = '<p style="color:#888; font-size:14px;">Пока пусто...</p>';
        return;
    }

    const mainComms = comms.filter(c => !c.parentId);
    list.innerHTML = mainComms.map(c => {
        const replies = comms.filter(r => r.parentId === c.id);
        return `
        <div class="comment-group" style="margin-bottom: 15px; border-bottom: 1px solid #222; padding-bottom: 10px;">
            <div class="comment-item">
                <p style="margin:0; font-size:15px;">${c.text}</p>
                <div class="comm-footer" style="margin-top:5px; font-size:12px; color:var(--accent); cursor:pointer;">
                    <span onclick="toggleReply(${c.id})">Ответить</span>
                </div>
            </div>
            <div id="replyBox-${c.id}" class="comm-box" style="display:none; margin-left:20px; margin-top:10px;">
                <input type="text" id="replyInput-${c.id}" placeholder="Ваш ответ..." style="background:none; border:1px solid #333; color:white; padding:5px;">
                <button onclick="addComment(${c.id})">></button>
            </div>
            <div style="margin-left:20px; border-left: 1px solid #333; margin-top:10px;">
                ${replies.map(r => `<div style="padding: 5px 10px; font-size:13px; color:#ccc;">${r.text}</div>`).join('')}
            </div>
        </div>`;
    }).join('');
}

// --- ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ---
window.toggleModal = () => {
    const m = document.getElementById('postModal');
    m.style.display = (m.style.display === 'flex') ? 'none' : 'flex';
};

window.closeFullPost = () => document.getElementById('fullPostView').style.display = 'none';

window.toggleReply = (id) => {
    const b = document.getElementById(`replyBox-${id}`);
    b.style.display = b.style.display === 'flex' ? 'none' : 'flex';
};

// Карусель
let slideIdx = 0;
window.moveSlide = (n) => {
    const track = document.getElementById('carouselTrack');
    const slides = document.querySelectorAll('.slide');
    if(!track || !slides.length) return;
    slideIdx = (slideIdx + n + slides.length) % slides.length;
    track.style.transform = `translateX(-${slideIdx * 100}%)`;
};

// Старт приложения
initApp();