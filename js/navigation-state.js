// ==========================================
// SERVICIOS - Persistencia de navegacion
// ==========================================

const STORAGE_KEY = "servicios-navigation-v1";

const VALID_SECTIONS = [
    "dashboard",
    "schedule",
    "requests",
    "personnel",
    "management"
];

const VALID_VIEWS = [
    "list",
    "create",
    "configuration"
];

const DEFAULT_STATE = {
    section: "dashboard",
    managementView: "list",
    serviceId: null,
    wizardStep: 0
};

let currentState = { ...DEFAULT_STATE };

let currentUserId = null;

let unsavedChanges = false;

let operationInProgress = false;


// ==========================================
// VALIDAR IDENTIFICADOR
// ==========================================

function isValidId(value) {

    return typeof value === "string" &&

        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
            .test(value);

}


// ==========================================
// VALIDAR ESTADO DE NAVEGACION
// ==========================================

function normalizeState(state) {

    const result = { ...DEFAULT_STATE };

    if (!state || typeof state !== "object") {

        return result;

    }

    if (VALID_SECTIONS.includes(state.section)) {

        result.section = state.section;

    }

    if (result.section !== "management") {

        return result;

    }

    if (VALID_VIEWS.includes(state.managementView)) {

        result.managementView =
            state.managementView;

    }

    if (result.managementView === "configuration") {

        if (!isValidId(state.serviceId)) {

            result.managementView = "list";

            return result;

        }

        result.serviceId = state.serviceId;

        if (
            Number.isInteger(state.wizardStep) &&
            state.wizardStep >= 0 &&
            state.wizardStep <= 7
        ) {

            result.wizardStep = state.wizardStep;

        }

    }

    return result;

}


// ==========================================
// DETECTAR RECARGA DE PAGINA
// ==========================================

function isPageReload() {

    try {

        const entries =
            performance.getEntriesByType(
                "navigation"
            );

        return entries[0]?.type === "reload";

    } catch {

        return false;

    }

}


// ==========================================
// GUARDAR POSICION ACTUAL
// ==========================================

function persistState() {

    if (!currentUserId) return;

    try {

        sessionStorage.setItem(

            STORAGE_KEY,

            JSON.stringify({

                userId: currentUserId,

                state: currentState

            })

        );

    } catch {

        // La aplicacion puede continuar
        // aunque el almacenamiento no este disponible.

    }

}


// ==========================================
// INICIALIZAR NAVEGACION
// ==========================================

export function initializeNavigationState(

    userId,

    allowRestore = true

) {

    currentUserId = userId;

    currentState = { ...DEFAULT_STATE };

    unsavedChanges = false;

    operationInProgress = false;

    updateUnloadProtection();

    if (allowRestore && isPageReload()) {

        try {

            const stored = JSON.parse(

                sessionStorage.getItem(STORAGE_KEY)

            );

            if (stored?.userId === userId) {

                currentState = normalizeState(

                    stored.state

                );

            }

        } catch {

            currentState = { ...DEFAULT_STATE };

        }

    }

    persistState();

    return getNavigationState();

}


// ==========================================
// CONSULTAR POSICION
// ==========================================

export function getNavigationState() {

    return { ...currentState };

}


// ==========================================
// ACTUALIZAR POSICION
// ==========================================

export function updateNavigationState(changes) {

    currentState = normalizeState({

        ...currentState,

        ...changes

    });

    persistState();

    return getNavigationState();

}


// ==========================================
// BORRAR POSICION
// ==========================================

export function clearNavigationState() {

    currentState = { ...DEFAULT_STATE };

    currentUserId = null;

    unsavedChanges = false;

    operationInProgress = false;

    updateUnloadProtection();

    try {

        sessionStorage.removeItem(STORAGE_KEY);

    } catch {

        // No impedir el cierre de sesion.

    }

}


// ==========================================
// CONTROL DE CAMBIOS SIN GUARDAR
// ==========================================

export function setUnsavedChanges(value) {

    unsavedChanges = Boolean(value);

    updateUnloadProtection();

}


export function hasUnsavedChanges() {

    return unsavedChanges;

}


// ==========================================
// CONTROL DE OPERACIONES EN CURSO
// ==========================================

export function setOperationInProgress(value) {

    operationInProgress = Boolean(value);

    updateUnloadProtection();

}


export function isOperationInProgress() {

    return operationInProgress;

}


// ==========================================
// CONFIRMAR SALIDA DE UNA PANTALLA
// ==========================================

export function confirmNavigation() {

    if (operationInProgress) {

        window.alert(

            "Hay una operación en curso. " +

            "Espera a que termine antes de salir."

        );

        return false;

    }

    if (unsavedChanges) {

        return window.confirm(

            "Hay cambios sin guardar. " +

            "Si continúas, se perderán. " +

            "¿Quieres salir de esta pantalla?"

        );

    }

    return true;

}


// ==========================================
// PROTEGER RECARGA Y CIERRE DE PAGINA
// ==========================================

function handleBeforeUnload(event) {

    if (!unsavedChanges && !operationInProgress) {

        return;

    }

    event.preventDefault();

    event.returnValue = "";

}


function updateUnloadProtection() {

    window.removeEventListener(

        "beforeunload",

        handleBeforeUnload

    );

    if (unsavedChanges || operationInProgress) {

        window.addEventListener(

            "beforeunload",

            handleBeforeUnload

        );

    }

}


// ==========================================
// LIMPIAR PROTECCIONES DE LA PANTALLA
// ==========================================

export function clearNavigationProtection() {

    unsavedChanges = false;

    operationInProgress = false;

    updateUnloadProtection();

}


// ==========================================
// RESTAURACION DESDE CACHE DE NAVEGACION
// ==========================================

window.addEventListener("pageshow", event => {

    if (event.persisted) {

        clearNavigationProtection();

        currentState = { ...DEFAULT_STATE };

        persistState();

        window.location.reload();

    }

});
