import { CONFIG } from "./config.js";
import {
    initializeNavigationState,
    clearNavigationState,
    confirmNavigation
} from "./navigation-state.js";
import { supabase } from "./supabase.js";
import {
    mountAdminPanel,
    unmountAdminPanel
} from "./admin/panel.js";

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

const areaTitle =
    document.getElementById("area-title");

const logoutButton =
    document.getElementById("logout-button");

const appVersion =
    document.getElementById("app-version");

const adminLoginForm =
    document.getElementById("admin-login-form");

const adminEmail =
    document.getElementById("admin-email");

const adminPassword =
    document.getElementById("admin-password");

const adminLoginButton =
    document.getElementById("admin-login-button");

const loginMessage =
    document.getElementById("login-message");

// ==========================================
// VERSION DE LA APLICACION
// ==========================================

appVersion.textContent =
    `${CONFIG.APP_NAME} · v${CONFIG.APP_VERSION}`;

// ==========================================
// GESTION DE PANTALLAS
// ==========================================

function showScreen(screen) {
    if (screen !== appScreen) {
        unmountAdminPanel();
    }
    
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

function showLoginMessage(message) {

    loginMessage.textContent = message;
    loginMessage.className = "status-error";

}

// ==========================================
// COMPROBAR CONEXION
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
            `Error de conexión: ${response.status}`
        );

    }

}

// ==========================================
// COMPROBAR PERMISOS DEL ADMINISTRADOR
// ==========================================

async function checkAdministrator(userId) {

    const { data, error } = await supabase
        .from("administrators")
        .select("id")
        .eq("auth_user_id", userId)
        .eq("active", true)
        .maybeSingle();

    if (error) {

        throw error;

    }

    return data !== null;

}

// ==========================================
// MOSTRAR AREA DE ADMINISTRACION
// ==========================================

function showAdministrator(userId, allowRestore = true) {

    initializeNavigationState(
        userId,
        allowRestore
    );

    areaTitle.textContent =
        "Área de administración";

    userName.textContent =
        "Administrador general. Acceso autorizado.";

    showScreen(appScreen);

    mountAdminPanel(
        document.getElementById("admin-panel")
    );

}

// ==========================================
// COMPROBAR SESION EXISTENTE
// ==========================================

async function checkUser() {

    const { data, error } =
        await supabase.auth.getSession();

    if (error) {

        throw error;

    }

    if (!data.session) {

        clearNavigationState();

        showScreen(loginScreen);
        return;

    }

    const { data: identity, error: identityError } =
        await supabase.auth.getUser();

    if (identityError || !identity.user) {

        throw new Error(
            "No se ha podido verificar la identidad."
        );

    }

    const authorized = await checkAdministrator(
        identity.user.id
    );

    if (!authorized) {

        const { error: logoutError } =
            await supabase.auth.signOut({
                scope: "local"
            });

        if (logoutError) throw logoutError;

        showScreen(loginScreen);

        showLoginMessage(
            "Esta cuenta no tiene acceso autorizado."
        );

        return;

    }

    showAdministrator(identity.user.id, true);

}

// ==========================================
// INICIO DE SESION DEL ADMINISTRADOR
// ==========================================

adminLoginForm.addEventListener(
    "submit",
    async (event) => {

        event.preventDefault();

        if (adminLoginButton.disabled) return;

        adminLoginButton.disabled = true;

        loginMessage.textContent = "";

        try {

            const { data, error } =
                await supabase.auth.signInWithPassword({

                    email: adminEmail.value.trim(),

                    password: adminPassword.value

                });

            if (error || !data.user) {

                showLoginMessage(
                    "No se ha podido iniciar sesión. " +
                    "Comprueba tus credenciales."
                );

                return;

            }

            const authorized =
                await checkAdministrator(data.user.id);

            if (!authorized) {

                const { error: logoutError } =
                    await supabase.auth.signOut({
                        scope: "local"
                    });

                if (logoutError) throw logoutError;

                showLoginMessage(
                    "Esta cuenta no tiene permisos " +
                    "de administrador."
                );

                return;

            }

            adminLoginForm.reset();

            showAdministrator(data.user.id, false);

        } catch (error) {

            try {

                await supabase.auth.signOut({
                    scope: "local"
                });

            } catch {

                // Mantener el acceso bloqueado.

            }

            showScreen(loginScreen);

            showLoginMessage(
                "No se ha podido verificar el acceso."
            );

        } finally {

            adminPassword.value = "";

            adminLoginButton.disabled = false;

        }

    }
);

// ==========================================
// CERRAR SESION
// ==========================================

logoutButton.addEventListener(
    "click",
    async () => {

        if (!confirmNavigation()) return;

        clearNavigationState();
        
        logoutButton.disabled = true;
        unmountAdminPanel();
        
        try {

            const { error } =
                await supabase.auth.signOut({
                    scope: "local"
                });

            if (error) throw error;

            userName.textContent = "";

            loginMessage.textContent = "";

            adminLoginForm.reset();

            showScreen(loginScreen);

        } catch (error) {

            showError(
                "No se ha podido cerrar la sesión. " +
                "Vuelve a intentarlo recargando la página."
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
        "Comprobando conexión con Supabase...";

    try {

        await checkConnection();

        await checkUser();

        adminLoginButton.disabled = false;

    } catch (error) {

        showError(
            "No se ha podido iniciar SERVICIOS. " +
            "Comprueba tu conexión a Internet " +
            "y vuelve a intentarlo."
        );

    }

}

initializeApp();
