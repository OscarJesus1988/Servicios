import { CONFIG } from "./config.js";
import { supabase } from "./supabase.js";

// ==========================================
// ELEMENTOS DE LA INTERFAZ
// ==========================================

const loadingScreen =
    document.getElementById("loading-screen");

const loginScreen =
    document.getElementById("login-screen");

const appScreen =
    document.getElementById("app-screen");

const connectionStatus =
    document.getElementById("connection-status");

const userName =
    document.getElementById("user-name");

const logoutButton =
    document.getElementById("logout-button");

const appVersion =
    document.getElementById("app-version");

// ==========================================
// VERSION DE LA APLICACION
// ==========================================

appVersion.textContent =
    `${CONFIG.APP_NAME} · v${CONFIG.APP_VERSION}`;

// ==========================================
// GESTION DE PANTALLAS
// ==========================================

function showScreen(screen) {

    loadingScreen.hidden = true;
    loginScreen.hidden = true;
    appScreen.hidden = true;

    screen.hidden = false;

}

function showError(message) {

    showScreen(loadingScreen);

    connectionStatus.textContent = message;
    connectionStatus.className = "status-error";

}

// ==========================================
// COMPROBAR CONEXION CON SUPABASE
// ==========================================

async function checkConnection() {

    const response = await fetch(
        `${CONFIG.SUPABASE_URL}/auth/v1/settings`,
        {
            method: "GET",
            headers: {
                apikey: CONFIG.SUPABASE_KEY
            },
            cache: "no-store"
        }
    );

    if (!response.ok) {

        throw new Error(
            `Error de conexion: ${response.status}`
        );

    }

    return true;

}

// ==========================================
// COMPROBAR IDENTIDAD DEL USUARIO
// ==========================================

async function checkUser() {

    const { data, error } =
        await supabase.auth.getSession();

    if (error) {

        throw error;

    }

    if (!data.session) {

        userName.textContent = "";

        showScreen(loginScreen);

        return;

    }

    const { data: identity, error: identityError } =
        await supabase.auth.getUser();

    if (identityError || !identity.user) {

        await supabase.auth.signOut({
            scope: "local"
        });

        showScreen(loginScreen);

        return;

    }

    // Pantalla provisional.
    // Los permisos y el perfil se comprobaran
    // en una fase posterior.

    userName.textContent =
        "Sesion autenticada. Area en desarrollo.";

    showScreen(appScreen);

}

// ==========================================
// CERRAR SESION
// ==========================================

logoutButton.addEventListener(
    "click",
    async () => {

        logoutButton.disabled = true;

        try {

            const { error } =
                await supabase.auth.signOut({
                    scope: "local"
                });

            if (error) {

                throw error;

            }

            userName.textContent = "";

            showScreen(loginScreen);

        } catch (error) {

            showError(
                "No se ha podido cerrar la sesion."
            );

        } finally {

            logoutButton.disabled = false;

        }

    }
);

// ==========================================
// INICIAR APLICACION
// ==========================================

async function initializeApp() {

    showScreen(loadingScreen);

    connectionStatus.textContent =
        "Comprobando conexion con Supabase...";

    try {

        await checkConnection();

        connectionStatus.textContent =
            "Conexion establecida correctamente.";

        connectionStatus.className =
            "status-success";

        await checkUser();

    } catch (error) {

        console.error(
            "Error de inicializacion:",
            error
        );

        showError(
            "No se ha podido iniciar SERVICIOS. " +
            "Comprueba tu conexion a Internet " +
            "y vuelve a intentarlo."
        );

    }

}

initializeApp();
