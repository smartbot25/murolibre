// ============================================================
// MuroLibre (ML) - app.js
// Firebase modular v10.12.2 (Authentication + Firestore)
// ============================================================

// 1) Yo importo Firebase como módulos ES directamente desde gstatic.com.
//    Ya no uso los archivos "compat" locales ni scripts dinámicos.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signInWithPopup, GoogleAuthProvider,
  signOut, updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, collection, addDoc, deleteDoc,
  query, orderBy, limit, onSnapshot, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// 2) Mis credenciales del proyecto "murolibre"
const firebaseConfig = {
  apiKey: "AIzaSyCLIp5o93P0Lk62PW31Z-dh9VDE2iZb1U4",
  authDomain: "murolibre.firebaseapp.com",
  projectId: "murolibre",
  storageBucket: "murolibre.firebasestorage.app",
  messagingSenderId: "6095462068",
  appId: "1:6095462068:web:878f0e3d38229540afc1e1"
};

// 3) Yo inicio Firebase y obtengo Auth y Firestore
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Yo aviso al script del index.html que el módulo cargó bien
window.__mlListo = true;

// ------------------------------------------------------------
// Referencias a elementos del HTML (yo las busco una sola vez)
// ------------------------------------------------------------
const $ = (id) => document.getElementById(id);

const el = {
  estadoCarga: $("estado-carga"),
  vistaAuth: $("vista-auth"),
  vistaApp: $("vista-app"),
  btnSalir: $("btn-salir"),
  formLogin: $("form-login"),
  inpNombre: $("inp-nombre"),
  inpEmail: $("inp-email"),
  inpPass: $("inp-pass"),
  btnLogin: $("btn-login"),
  btnRegistro: $("btn-registro"),
  btnGoogle: $("btn-google"),
  msgAuth: $("msg-auth"),
  perfilCard: $("perfil-card"),
  perfilAvatar: $("perfil-avatar"),
  perfilNombre: $("perfil-nombre"),
  perfilEmail: $("perfil-email"),
  perfilBio: $("perfil-bio"),
  formPerfil: $("form-perfil"),
  inpPerfilNombre: $("inp-perfil-nombre"),
  inpPerfilBio: $("inp-perfil-bio"),
  inpColorAcento: $("inp-color-acento"),
  inpColorFondo: $("inp-color-fondo"),
  msgPerfil: $("msg-perfil"),
  formPost: $("form-post"),
  inpPost: $("inp-post"),
  contador: $("contador"),
  btnPublicar: $("btn-publicar"),
  msgPost: $("msg-post"),
  feed: $("feed")
};

// Aquí yo guardo el estado de la sesión
let usuario = null;          // usuario actual de Firebase
let perfil = null;           // datos de su perfil en Firestore
let nombrePendiente = null;  // nombre que escribió al registrarse (para no perderlo)
let cancelarFeed = null;     // función para dejar de escuchar el muro

const COLOR_ACENTO_DEFECTO = "#00f0ff";
const COLOR_FONDO_DEFECTO = "#1c1c1c";

// ------------------------------------------------------------
// Utilidades
// ------------------------------------------------------------

// Yo traduzco los códigos de error de Firebase a mensajes claros en español
function traducirError(e) {
  const codigo = (e && e.code) || "";
  const mensajes = {
    "auth/invalid-email": "El correo no es válido.",
    "auth/missing-email": "Escribe tu correo.",
    "auth/missing-password": "Escribe tu contraseña.",
    "auth/weak-password": "La contraseña debe tener al menos 6 caracteres.",
    "auth/email-already-in-use": "Ese correo ya está registrado. Prueba con Iniciar Sesión.",
    "auth/invalid-credential": "Correo o contraseña incorrectos.",
    "auth/user-not-found": "Correo o contraseña incorrectos.",
    "auth/wrong-password": "Correo o contraseña incorrectos.",
    "auth/network-request-failed": "No hay conexión con Firebase. Revisa tu internet.",
    "auth/too-many-requests": "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
    "auth/popup-closed-by-user": "Cerraste la ventana de Google antes de terminar.",
    "auth/cancelled-popup-request": "Se canceló la ventana de Google. Inténtalo de nuevo.",
    "auth/popup-blocked": "El navegador bloqueó la ventana de Google. Permite ventanas emergentes.",
    "auth/unauthorized-domain": "Este dominio no está autorizado en Firebase. Abre la app en http://localhost:5500 o agrega 127.0.0.1 en Authentication > Configuración > Dominios autorizados.",
    "auth/operation-not-allowed": "Ese método de acceso no está habilitado en Firebase (Authentication > Método de acceso).",
    "permission-denied": "Firestore rechazó la operación. Revisa tus reglas de seguridad.",
    "unavailable": "Firestore no está disponible ahora mismo. Revisa tu internet."
  };
  return mensajes[codigo] || ("Error inesperado: " + (codigo || (e && e.message) || "desconocido"));
}

// Yo muestro un mensaje (ok = verde, si no = rojo) en el elemento indicado
function mostrarMensaje(elemento, texto, ok = false) {
  elemento.textContent = texto || "";
  elemento.className = "mensaje" + (texto ? (ok ? " mensaje-ok" : " mensaje-error") : "");
}

// Yo bloqueo o desbloqueo los botones mientras espero a Firebase
function ocupado(estado) {
  [el.btnLogin, el.btnRegistro, el.btnGoogle].forEach((b) => (b.disabled = estado));
}

// Yo valido que el color tenga formato #rrggbb antes de usarlo
function colorValido(c, defecto) {
  return /^#[0-9a-fA-F]{6}$/.test(c || "") ? c : defecto;
}

// ------------------------------------------------------------
// Registro, inicio de sesión y Google
// ------------------------------------------------------------

// Inicio de sesión con correo y contraseña
async function iniciarSesion() {
  mostrarMensaje(el.msgAuth, "");
  const email = el.inpEmail.value.trim();
  const pass = el.inpPass.value;
  if (!email || !pass) return mostrarMensaje(el.msgAuth, "Escribe tu correo y tu contraseña.");
  ocupado(true);
  try {
    await signInWithEmailAndPassword(auth, email, pass);
    // Si sale bien, onAuthStateChanged cambia la vista solo
  } catch (e) {
    mostrarMensaje(el.msgAuth, traducirError(e));
  } finally {
    ocupado(false);
  }
}

// Crear cuenta nueva con correo y contraseña
async function crearCuenta() {
  mostrarMensaje(el.msgAuth, "");
  const nombre = el.inpNombre.value.trim();
  const email = el.inpEmail.value.trim();
  const pass = el.inpPass.value;
  if (!nombre) return mostrarMensaje(el.msgAuth, "Escribe tu nombre visible para crear la cuenta.");
  if (!email || !pass) return mostrarMensaje(el.msgAuth, "Escribe tu correo y una contraseña.");
  ocupado(true);
  try {
    nombrePendiente = nombre; // yo lo guardo antes, porque onAuthStateChanged se dispara muy rápido
    const cred = await createUserWithEmailAndPassword(auth, email, pass);
    await updateProfile(cred.user, { displayName: nombre });
  } catch (e) {
    nombrePendiente = null;
    mostrarMensaje(el.msgAuth, traducirError(e));
  } finally {
    ocupado(false);
  }
}

// Acceso con Google (ventana emergente)
async function entrarConGoogle() {
  mostrarMensaje(el.msgAuth, "");
  ocupado(true);
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (e) {
    mostrarMensaje(el.msgAuth, traducirError(e));
  } finally {
    ocupado(false);
  }
}

// Cerrar sesión
async function salir() {
  try {
    await signOut(auth);
  } catch (e) {
    console.error("Error al salir:", e);
  }
}

// ------------------------------------------------------------
// Perfil en Firestore: colección "users", documento = uid
// ------------------------------------------------------------

// Yo cargo el perfil; si no existe todavía, lo creo con valores por defecto
async function asegurarPerfil(u) {
  const ref = doc(db, "users", u.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) return snap.data();

  const nombre = nombrePendiente || u.displayName || (u.email ? u.email.split("@")[0] : "Usuario");
  const nuevo = {
    displayName: nombre,
    bio: "",
    accent: COLOR_ACENTO_DEFECTO,
    bg: COLOR_FONDO_DEFECTO,
    createdAt: serverTimestamp()
  };
  await setDoc(ref, nuevo);
  nombrePendiente = null;
  return { ...nuevo, createdAt: null };
}

// Yo pinto el perfil en pantalla y aplico los colores elegidos
function pintarPerfil() {
  if (!perfil || !usuario) return;
  const acento = colorValido(perfil.accent, COLOR_ACENTO_DEFECTO);
  const fondo = colorValido(perfil.bg, COLOR_FONDO_DEFECTO);

  document.documentElement.style.setProperty("--acento", acento);
  el.perfilCard.style.background = fondo;

  const nombre = perfil.displayName || "Usuario";
  el.perfilNombre.textContent = nombre;
  el.perfilEmail.textContent = usuario.email || "";
  el.perfilBio.textContent = perfil.bio || "Aún no escribiste tu biografía.";
  el.perfilAvatar.textContent = nombre.charAt(0).toUpperCase();

  // Yo relleno el formulario de edición con los valores actuales
  el.inpPerfilNombre.value = nombre;
  el.inpPerfilBio.value = perfil.bio || "";
  el.inpColorAcento.value = acento;
  el.inpColorFondo.value = fondo;
}

// Guardar los cambios del perfil
async function guardarPerfil(evento) {
  evento.preventDefault();
  mostrarMensaje(el.msgPerfil, "");
  const nombre = el.inpPerfilNombre.value.trim();
  if (!nombre) return mostrarMensaje(el.msgPerfil, "El nombre visible no puede estar vacío.");

  const cambios = {
    displayName: nombre,
    bio: el.inpPerfilBio.value.trim().slice(0, 160),
    accent: colorValido(el.inpColorAcento.value, COLOR_ACENTO_DEFECTO),
    bg: colorValido(el.inpColorFondo.value, COLOR_FONDO_DEFECTO)
  };
  try {
    await setDoc(doc(db, "users", usuario.uid), cambios, { merge: true });
    perfil = { ...perfil, ...cambios };
    pintarPerfil();
    mostrarMensaje(el.msgPerfil, "Perfil guardado.", true);
  } catch (e) {
    mostrarMensaje(el.msgPerfil, traducirError(e));
  }
}

// ------------------------------------------------------------
// Muro: colección "posts" en orden cronológico (lo más nuevo arriba)
// ------------------------------------------------------------

// Publicar un mensaje
async function publicar(evento) {
  evento.preventDefault();
  mostrarMensaje(el.msgPost, "");
  const texto = el.inpPost.value.trim();
  if (!texto) return mostrarMensaje(el.msgPost, "Escribe algo antes de publicar.");

  el.btnPublicar.disabled = true;
  try {
    await addDoc(collection(db, "posts"), {
      uid: usuario.uid,
      authorName: (perfil && perfil.displayName) || usuario.displayName || "Usuario",
      authorColor: colorValido(perfil && perfil.accent, COLOR_ACENTO_DEFECTO),
      text: texto.slice(0, 280),
      createdAt: serverTimestamp()
    });
    el.inpPost.value = "";
    el.contador.textContent = "0 / 280";
  } catch (e) {
    mostrarMensaje(el.msgPost, traducirError(e));
  } finally {
    el.btnPublicar.disabled = false;
  }
}

// Yo escucho el muro en tiempo real (últimos 50 mensajes)
function escucharMuro() {
  detenerMuro();
  const q = query(collection(db, "posts"), orderBy("createdAt", "desc"), limit(50));
  cancelarFeed = onSnapshot(
    q,
    (snap) => {
      el.feed.textContent = "";
      if (snap.empty) {
        const vacio = document.createElement("p");
        vacio.className = "sub";
        vacio.textContent = "Todavía no hay mensajes. ¡Sé el primero en escribir!";
        el.feed.appendChild(vacio);
        return;
      }
      snap.forEach((d) => el.feed.appendChild(crearTarjetaPost(d.id, d.data({ serverTimestamps: "estimate" }))));
    },
    (e) => {
      el.feed.textContent = "";
      const err = document.createElement("p");
      err.className = "mensaje mensaje-error";
      err.textContent = traducirError(e);
      el.feed.appendChild(err);
    }
  );
}

function detenerMuro() {
  if (cancelarFeed) {
    cancelarFeed();
    cancelarFeed = null;
  }
}

// Yo armo cada mensaje con textContent (nunca innerHTML) para evitar inyección de código
function crearTarjetaPost(id, p) {
  const tarjeta = document.createElement("article");
  tarjeta.className = "tarjeta post";
  tarjeta.style.borderLeftColor = colorValido(p.authorColor, COLOR_ACENTO_DEFECTO);

  const cabecera = document.createElement("div");
  cabecera.className = "post-cabecera";

  const autor = document.createElement("strong");
  autor.textContent = p.authorName || "Usuario";

  const fecha = document.createElement("span");
  fecha.className = "sub";
  fecha.textContent = p.createdAt && p.createdAt.toDate
    ? p.createdAt.toDate().toLocaleString("es-PE", { dateStyle: "medium", timeStyle: "short" })
    : "";

  cabecera.append(autor, fecha);

  const cuerpo = document.createElement("p");
  cuerpo.className = "post-texto";
  cuerpo.textContent = p.text || "";

  tarjeta.append(cabecera, cuerpo);

  // Solo el dueño del mensaje ve el botón de borrar
  if (usuario && p.uid === usuario.uid) {
    const borrar = document.createElement("button");
    borrar.type = "button";
    borrar.className = "btn-borrar";
    borrar.textContent = "Borrar";
    borrar.addEventListener("click", async () => {
      if (!window.confirm("¿Borrar este mensaje?")) return;
      try {
        await deleteDoc(doc(db, "posts", id));
      } catch (e) {
        mostrarMensaje(el.msgPost, traducirError(e));
      }
    });
    tarjeta.appendChild(borrar);
  }
  return tarjeta;
}

// ------------------------------------------------------------
// Conexión de eventos (yo no uso onclick en el HTML)
// ------------------------------------------------------------
el.formLogin.addEventListener("submit", (e) => { e.preventDefault(); iniciarSesion(); });
el.btnRegistro.addEventListener("click", crearCuenta);
el.btnGoogle.addEventListener("click", entrarConGoogle);
el.btnSalir.addEventListener("click", salir);
el.formPerfil.addEventListener("submit", guardarPerfil);
el.formPost.addEventListener("submit", publicar);
el.inpPost.addEventListener("input", () => {
  el.contador.textContent = el.inpPost.value.length + " / 280";
});

// ------------------------------------------------------------
// Yo vigilo la sesión: aquí se decide qué pantalla se ve
// ------------------------------------------------------------
onAuthStateChanged(auth, async (u) => {
  usuario = u;

  if (!u) {
    // Sin sesión: muestro login y limpio todo
    detenerMuro();
    perfil = null;
    el.vistaApp.classList.add("oculto");
    el.btnSalir.classList.add("oculto");
    el.vistaAuth.classList.remove("oculto");
    el.feed.textContent = "";
    document.documentElement.style.removeProperty("--acento");
    el.estadoCarga.textContent = "Firebase conectado. Ya puedes entrar.";
    el.estadoCarga.className = "estado estado-ok";
    return;
  }

  // Con sesión: cargo el perfil y muestro la app
  el.vistaAuth.classList.add("oculto");
  el.vistaApp.classList.remove("oculto");
  el.btnSalir.classList.remove("oculto");
  try {
    perfil = await asegurarPerfil(u);
  } catch (e) {
    console.error("No pude cargar el perfil:", e);
    perfil = { displayName: u.displayName || "Usuario", bio: "", accent: COLOR_ACENTO_DEFECTO, bg: COLOR_FONDO_DEFECTO };
    mostrarMensaje(el.msgPerfil, traducirError(e));
  }
  pintarPerfil();
  escucharMuro();
});