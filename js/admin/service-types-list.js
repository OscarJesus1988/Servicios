import {
    setOperationInProgress
} from "../navigation-state.js";

import {
    WEEKDAYS,
    SENIORITY_DIRECTIONS,
    formatServiceTime,
    getServiceTypes,
    setServiceTypeActive,
    loadDefaultServiceTypes,
    deleteServiceType
} from "./service-types.js";


// Crear botones

function createButton(
    label,
    handler,
    secondary = false
) {
    const button =
        document.createElement("button");

    button.type = "button";
    button.textContent = label;

    if (secondary) {
        button.className = "secondary-button";
    }

    button.addEventListener("click", handler);

    return button;
}


// Obtener mensajes de error

function getErrorMessage(error) {

    const message = error?.message ?? "";

    const knownMessages = [
        "El horario se solapa con el tipo de servicio:",
        "El servicio debe estar en borrador",
        "El servicio no existe",
        "El tipo de servicio no existe",
        "No se puede desactivar un tipo de servicio",
        "Existen recuperaciones pendientes",
        "Existen deudas pendientes",
        "Debes deshabilitar el tipo antes de eliminarlo",
        "No se puede eliminar un tipo de servicio que ya ha sido utilizado",
        "No se puede modificar un tipo de servicio eliminado"
    ];

    if (error?.code === "42501") {
        return "No tienes permisos para realizar esta operación.";
    }

    if (
        knownMessages.some(
            item => message.startsWith(item)
        )
    ) {
        return message;
    }

    return "No se ha podido confirmar la operación. Actualiza el listado antes de volver a intentarlo.";
}


// Mostrar un tipo de servicio

function createTypeCard(
    type,
    onConfigure,
    onChangeStatus,
    onDelete
) {

    const card =
        document.createElement("article");

    card.className = "service-type-card";

    const header =
        document.createElement("div");

    header.className = "service-type-header";

    const name =
        document.createElement("h3");

    name.textContent = type.name;

    const status =
        document.createElement("span");

    status.className = type.active
        ? "service-status service-status-active"
        : "service-status service-status-archived";

    status.textContent = type.active
        ? "Habilitado"
        : "Deshabilitado";

    header.append(name, status);


    // Horarios

    const schedule =
        document.createElement("p");

    schedule.className = "service-type-schedule";

    schedule.textContent =
        `${WEEKDAYS[type.start_weekday]} ` +
        `${formatServiceTime(type.start_time)} — ` +
        `${WEEKDAYS[type.end_weekday]} ` +
        `${formatServiceTime(type.end_time)}`;


    // Sentido de nombramiento

    const direction =
        document.createElement("p");

    direction.className = "service-type-direction";

    direction.textContent =
        SENIORITY_DIRECTIONS[
            type.seniority_direction
        ] ?? "Sentido no configurado";


    // Composicion obligatoria

    const composition =
        document.createElement("p");

    composition.className =
        "service-type-composition";

    composition.textContent =
        "1 titular + 1 imaginaria";


    // Acciones

    const actions =
        document.createElement("div");

    actions.className =
        "service-type-actions";

    const configureButton = createButton(
        "Configurar",
        () => onConfigure(type)
    );

    const statusButton = createButton(
        type.active
            ? "Deshabilitar"
            : "Habilitar",
        () => onChangeStatus(type),
        true
    );

    actions.append(
        configureButton,
        statusButton
    );


    // Eliminar solo tipos deshabilitados

    if (!type.active) {

        const deleteButton = createButton(
            "Eliminar",
            () => onDelete(type),
            true
        );

        deleteButton.style.color = "#b91c1c";
        deleteButton.style.borderColor = "#b91c1c";

        actions.appendChild(deleteButton);
    }

    card.append(
        header,
        schedule,
        direction,
        composition,
        actions
    );

    return card;
}


// Pantalla de tipos de servicio

export function renderServiceTypesList(
    container,
    serviceId,
    onCreate,
    onConfigure,
    onBack,
    onContinue
) {

    let busy = false;
    let types = [];
    let loaded = false;


    const section =
        document.createElement("section");

    section.className =
        "service-types-section";


    const heading =
        document.createElement("h2");

    heading.textContent =
        "Tipos de servicio";


    const description =
        document.createElement("p");

    description.textContent =
        "Configura los turnos que componen este servicio. " +
        "Todos tendrán un titular y una imaginaria.";


    const toolbar =
        document.createElement("div");

    toolbar.className =
        "service-types-toolbar";


    const createTypeButton = createButton(
        "+ Nuevo tipo de servicio",
        () => {
            if (!busy && loaded) {
                onCreate();
            }
        }
    );


    const defaultsButton = createButton(
        "Cargar tipos de servicio predeterminados",

        async () => {

            if (busy || !loaded) return;

            if (!window.confirm(
                "Se crearán los tipos Diario y Fin de semana " +
                "que todavía no existan. " +
                "No se modificarán los tipos existentes. ¿Continuar?"
            )) {
                return;
            }

            await performOperation(async () => {

                const result =
                    await loadDefaultServiceTypes(
                        serviceId
                    );

                return (
                    `${result.created_count} tipos creados. ` +
                    `${result.skipped_count} tipos existentes conservados.`
                );
            });
        },

        true
    );

    toolbar.append(
        createTypeButton,
        defaultsButton
    );


    // Mensajes de estado

    const message =
        document.createElement("p");

    message.className =
        "service-form-message";

    message.setAttribute("role", "status");

    message.setAttribute(
        "aria-live",
        "polite"
    );


    // Listado

    const list =
        document.createElement("div");

    list.className =
        "service-types-grid";


    // Navegacion

    const navigation =
        document.createElement("div");

    navigation.className =
        "service-form-actions";

    const backButton = createButton(
        "Paso anterior",
        () => {
            if (!busy) onBack();
        },
        true
    );

    const continueButton = createButton(
        "Continuar",
        () => {
            if (
                !busy &&
                loaded &&
                types.some(type => type.active)
            ) {
                onContinue();
            }
        }
    );

    navigation.append(
        backButton,
        continueButton
    );


    // Actualizar disponibilidad de botones

    function updateButtons() {

        createTypeButton.disabled =
            busy || !loaded;

        defaultsButton.disabled =
            busy || !loaded;

        backButton.disabled = busy;

        continueButton.disabled =
            busy ||
            !loaded ||
            !types.some(type => type.active);

        list.querySelectorAll("button")
            .forEach(button => {
                button.disabled = busy;
            });
    }


    // Mostrar mensajes

    function showMessage(
        text,
        isError = false
    ) {

        message.textContent = text;

        message.className = isError
            ? "service-form-message status-error"
            : "service-form-message status-success";
    }


    // Cambiar estado de un tipo

    async function changeStatus(type) {

        if (busy || !loaded) return;

        const newActive = !type.active;

        const action = newActive
            ? "habilitar"
            : "deshabilitar";

        if (!window.confirm(
            `¿Quieres ${action} el tipo de servicio "${type.name}"?`
        )) {
            return;
        }

        await performOperation(async () => {

            await setServiceTypeActive(
                type.id,
                newActive
            );

            return newActive
                ? "Tipo de servicio habilitado correctamente."
                : "Tipo de servicio deshabilitado correctamente.";
        });
    }


    // Eliminar un tipo de servicio

    async function removeType(type) {

        if (busy || !loaded || type.active) return;

        if (!window.confirm(
            `¿Quieres eliminar el tipo de servicio "${type.name}"? ` +
            "Desaparecerá del listado y no podrá volver a habilitarse. " +
            "Se conservará el historial de auditoría."
        )) {
            return;
        }

        await performOperation(async () => {

            await deleteServiceType(type.id);

            return "Tipo de servicio eliminado correctamente.";
        });
    }


    // Actualizar listado

    async function refreshList() {

        loaded = false;

        updateButtons();

        try {

            const result =
                await getServiceTypes(serviceId);

            if (!section.isConnected) {
                return false;
            }

            types = result;

            list.replaceChildren();

            if (types.length === 0) {

                const empty =
                    document.createElement("p");

                empty.className =
                    "section-placeholder";

                empty.textContent =
                    "Todavía no hay tipos de servicio configurados.";

                list.appendChild(empty);

            } else {

                types.forEach(type => {

                    const card = createTypeCard(
                        type,

                        selectedType => {
                            if (!busy && loaded) {
                                onConfigure(selectedType);
                            }
                        },

                        changeStatus,
                        removeType
                    );

                    list.appendChild(card);
                });
            }

            loaded = true;

            return true;

        } catch (error) {

            if (!section.isConnected) {
                return false;
            }

            types = [];
            loaded = false;

            list.replaceChildren();

            const retryButton = createButton(
                "Volver a cargar",

                async () => {

                    if (busy) return;

                    busy = true;

                    updateButtons();

                    try {

                        if (await refreshList()) {
                            showMessage("");
                        }

                    } finally {

                        busy = false;

                        updateButtons();
                    }
                },

                true
            );

            list.appendChild(retryButton);

            showMessage(
                "No se ha podido cargar el listado de tipos de servicio.",
                true
            );

            return false;

        } finally {

            updateButtons();
        }
    }


    // Ejecutar operaciones evitando pulsaciones duplicadas

    async function performOperation(operation) {

        if (busy) return;

        busy = true;

        setOperationInProgress(true);

        updateButtons();

        showMessage("Procesando...");

        try {

            const resultMessage =
                await operation();

            if (!section.isConnected) return;

            const refreshed =
                await refreshList();

            if (refreshed) {

                showMessage(resultMessage);

            } else if (section.isConnected) {

                showMessage(
                    resultMessage +
                    " No se ha podido actualizar el listado.",
                    true
                );
            }

        } catch (error) {

            if (!section.isConnected) return;

            const errorMessage =
                getErrorMessage(error);

            const refreshed =
                await refreshList();

            if (refreshed) {

                showMessage(
                    errorMessage,
                    true
                );
            }

        } finally {

            busy = false;

            if (section.isConnected) {

                setOperationInProgress(false);

                updateButtons();

            }
        }
    }


    // Montar pantalla

    section.append(
        heading,
        description,
        toolbar,
        message,
        list,
        navigation
    );

    container.replaceChildren(section);

    updateButtons();

    refreshList();
}
