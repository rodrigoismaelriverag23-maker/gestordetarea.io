// Importaciones de Firebase Realtime Database y Auth (necesario si se usa type="module")
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth, signInAnonymously, signInWithCustomToken } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getDatabase, ref, push, remove, update, onValue } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-database.js";

// Variables globales de Firebase
let db;
let auth;
let tareasRef;
let userId;

// 1. Configuración de Firebase y Autenticación
// Utilizamos las variables proporcionadas por el entorno para la configuración
const firebaseConfig = typeof __firebase_config !== 'undefined' 
    ? JSON.parse(__firebase_config) 
    : {};
const initialAuthToken = typeof __initial_auth_token !== 'undefined' 
    ? __initial_auth_token 
    : null;
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';


async function initializeFirebase() {
    try {
        const app = initializeApp(firebaseConfig);
        auth = getAuth(app);
        db = getDatabase(app);

        // Autenticación: Usa el token personalizado o inicia de forma anónima
        if (initialAuthToken) {
            await signInWithCustomToken(auth, initialAuthToken);
        } else {
            await signInAnonymously(auth);
        }
        
        userId = auth.currentUser?.uid || 'anonymous';
        
        // La referencia de la base de datos se basa en el ID de la aplicación y el usuario 
        // para garantizar la seguridad y separación de datos
        tareasRef = ref(db, `apps/${appId}/users/${userId}/tasks`);
        
        console.log(`[Firebase] Inicializado. User ID: ${userId}`);
        
        // Una vez inicializado, comenzamos a escuchar los datos
        escucharTareas(); 

    } catch (error) {
        console.error("[Firebase] Error al inicializar o autenticar:", error);
        document.getElementById('tareas').innerHTML = '<p style="color: red;">[ERROR] No se pudo conectar a Firebase.</p>';
    }
}

// 2. Función para obtener y mostrar tareas (READ - en tiempo real)
function escucharTareas() {
    const tareasDiv = document.getElementById('tareas');
    tareasDiv.innerHTML = '<p>Conectando con la base de datos...</p>';

    // onValue escucha los cambios en tiempo real, reemplazando a obtenerTareas()
    onValue(tareasRef, (snapshot) => {
        const data = snapshot.val();
        tareasDiv.innerHTML = ''; // Limpiar lista
        
        if (data) {
            const taskKeys = Object.keys(data);
            
            taskKeys.forEach(key => {
                const tarea = data[key];
                const tareaDiv = document.createElement('div');
                // Agregamos una clase para posibles estilos de completada
                tareaDiv.className = `tarea ${tarea.completada ? 'completada' : 'pendiente'}`;

                const estadoTexto = tarea.completada ? 'Completada' : 'Pendiente';
                const toggleTexto = tarea.completada ? 'Marcar como Pendiente' : 'Marcar como Completada';

                // Usamos el 'key' de Firebase como el ID único
                tareaDiv.innerHTML = `
                    <p>${tarea.descripcion} (${estadoTexto})</p>
                    <div>
                        <button onclick="eliminarTarea('${key}')">Eliminar</button>
                        <button onclick="toggleCompletada('${key}', ${tarea.completada})">
                            ${toggleTexto}
                        </button>
                    </div>
                `;
                tareasDiv.appendChild(tareaDiv);
            });
        } else {
            tareasDiv.innerHTML = '<p>No hay tareas. ¡Agrega una!</p>';
        }
    });
}

// 3. Función para crear una tarea (CREATE)
async function crearTarea() {
    const descripcionInput = document.getElementById('descripcion');
    const descripcion = descripcionInput.value.trim();

    // Reemplaza el 'alert()' por un mensaje de error en la consola para entornos embebidos
    if (!descripcion) {
        console.warn("La descripción de la tarea no puede estar vacía.");
        return;
    } 
    if (!tareasRef) return console.error("Referencia de Firebase no inicializada.");

    try {
        // push() añade un nuevo elemento con una clave única
        await push(tareasRef, { 
            descripcion: descripcion, 
            completada: false 
        });
        
        descripcionInput.value = ''; // Limpiar el campo
        // onValue actualizará la interfaz automáticamente
        
    } catch (error) {
        console.error("Error al crear la tarea en Firebase:", error);
    }
}

// 4. Función para eliminar una tarea (DELETE)
async function eliminarTarea(key) {
    // Reemplaza 'confirm' (no permitido en el entorno) con una acción directa
    // Si necesitas confirmación, deberías usar un modal UI personalizado.
    if (!db || !userId) return console.error("Firebase no está listo.");

    try {
        const itemRef = ref(db, `apps/${appId}/users/${userId}/tasks/${key}`);
        await remove(itemRef);
        // onValue se encarga de actualizar la interfaz
    } catch (error) {
        console.error("Error al eliminar la tarea en Firebase:", error);
    }
}

// 5. Función para marcar/desmarcar como completada (UPDATE)
async function toggleCompletada(key, completadaActual) {
    if (!db || !userId) return console.error("Firebase no está listo.");

    try {
        const itemRef = ref(db, `apps/${appId}/users/${userId}/tasks/${key}`);
        // update() solo cambia el campo especificado
        await update(itemRef, { 
            completada: !completadaActual 
        });
        // onValue se encarga de actualizar la interfaz
    } catch (error) {
        console.error("Error al actualizar la tarea en Firebase:", error);
    }
}

// 6. Iniciar la aplicación
document.addEventListener('DOMContentLoaded', initializeFirebase);

// NOTA: Es necesario exponer las funciones al ámbito global (window) para que los
// atributos 'onclick' del HTML puedan encontrarlas, ya que estamos usando modules.
window.crearTarea = crearTarea;
window.eliminarTarea = eliminarTarea;
window.toggleCompletada = toggleCompletada;
