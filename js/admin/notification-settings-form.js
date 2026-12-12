import {

    NOTIFICATION_GROUPS,

    NOTIFICATION_FIELDS,

    DEFAULT_NOTIFICATION_SETTINGS,

    extractNotificationSettings,

    validateNotificationSettings,

    getNotificationSettings,

    saveNotificationSettings,

    getNotificationSettingsErrorMessage

} from "./notification-settings.js";


import {

    setUnsavedChanges,

    setOperationInProgress

} from "../navigation-state.js";



function createElement(tag, className, text) {

    const element = document.createElement(tag);


    if (className) {

        element.className = className;

    }


    if (text !== undefined) {

        element.textContent = text;

    }


    return element;

}


function createButton(text, className = "") {

    const button = createElement(
        "button",
        className,
        text
    );


    button.type = "button";


    return button;

}


function formatValue(value) {

    if (typeof value === "boolean") {

        return value ? "Sí" : "No";

    }


    return `${value} horas`;

}



export function renderNotificationSettingsForm(

    container,

    serviceId,

    onBack,

    onContinue

) {

    let configuration = null;

    let loaded = false;

    let busy = false;


    const controls = new Map();



    // =============================================
    // ESTRUCTURA PRINCIPAL
    // =============================================

    const section = createElement(

        "section",

        "service-rules-section notification-settings-section"

    );


    const heading = createElement(

        "h2",

        "",

        "Notificaciones"

    );


    const description = createElement(

        "p",

        "notification-description",

        "Configura los avisos y recordatorios del servicio. Solo el administrador puede modificar estas opciones."

    );


    const versionInfo = createElement(

        "div",

        "service-rules-version",

        "Cargando configuración..."

    );


    const message = createElement(

        "p",

        "notification-message"

    );


    message.setAttribute("role", "status");



    // =============================================
    // BARRA DE HERRAMIENTAS
    // =============================================

    const toolbar = createElement(

        "div",

        "service-rules-toolbar"

    );


    const defaultsButton = createButton(
        "Cargar valores predeterminados"
    );


    const reloadButton = createButton(
        "Actualizar"
    );


    toolbar.append(

        defaultsButton,

        reloadButton

    );



    // =============================================
    // FORMULARIO
    // =============================================

    const form = createElement(

        "form",

        "notification-settings-form"

    );


    form.noValidate = true;


    const groupsContainer = createElement(

        "div",

        "notification-settings-groups"

    );


    for (const group of NOTIFICATION_GROUPS) {

        const groupSection = createElement(

            "section",

            "notification-settings-group"

        );


        const groupHeading = createElement(

            "h3",

            "",

            group.title

        );


        groupSection.append(groupHeading);


        for (const [key, labelText, type] of group.fields) {

            const row = createElement(

                "div",

                "generation-settings-row"

            );


            const label = createElement("label");


            const labelContent = createElement(

                "span",

                "",

                labelText

            );


            let control;


            if (type === "boolean") {

                control = createElement("select");


                for (const [value, text] of [

                    ["true", "Sí"],

                    ["false", "No"]

                ]) {

                    const option = createElement(

                        "option",

                        "",

                        text

                    );


                    option.value = value;


                    control.append(option);

                }

            } else {

    control = createElement("select");

    for (const hours of [24, 48, 72, 96, 120]) {

        const option = createElement(

            "option",

            "",

            `${hours} h`

        );

        option.value = String(hours);

        control.append(option);

    }

}


            control.name = key;


            controls.set(key, control);


            label.append(

                labelContent,

                control

            );


            row.append(label);


            groupSection.append(row);

        }


        if (group.description) {

            const help = createElement(

                "p",

                "notification-group-help",

                group.description

            );


            groupSection.append(help);

        }


        groupsContainer.append(groupSection);

    }



    // =============================================
    // INFORMACION DE PERMISOS
    // =============================================

    const permissionsInfo = createElement(

        "div",

        "notification-permissions-info"

    );


    permissionsInfo.append(

        createElement(

            "strong",

            "",

            "Configuración exclusiva del administrador"

        ),

        createElement(

            "p",

            "",

            "Los trabajadores podrán consultar sus notificaciones y marcarlas como leídas, pero no podrán modificar estas opciones."

        )

    );



    // =============================================
    // BOTONES INFERIORES
    // =============================================

    const actions = createElement(

        "div",

        "notification-settings-actions"

    );


    const backButton = createButton(

        "Paso anterior",

        "secondary-button"

    );


    const saveButton = createButton(

        "Guardar y continuar"

    );


    saveButton.type = "submit";


    actions.append(

        backButton,

        saveButton

    );


    form.append(

        groupsContainer,

        permissionsInfo,

        actions

    );



    // =============================================
    // VENTANA DE CONFIRMACION
    // =============================================

    const confirmationDialog = createElement(

        "dialog",

        "notification-confirmation-dialog"

    );


    const dialogHeading = createElement(

        "h3",

        "",

        "Confirmar cambios"

    );


    const dialogDescription = createElement(

        "p",

        "",

        "Vas a modificar la configuración de notificaciones del servicio."

    );


    const changesContainer = createElement(

        "div",

        "notification-changes"

    );


    const warning = createElement(

        "p",

        "notification-warning"

    );


    const dialogActions = createElement(

        "div",

        "notification-settings-actions"

    );


    const cancelConfirmationButton = createButton(

        "Cancelar",

        "secondary-button"

    );


    const confirmButton = createButton(

        "Confirmar y guardar"

    );


    dialogActions.append(

        cancelConfirmationButton,

        confirmButton

    );


    confirmationDialog.append(

        dialogHeading,

        dialogDescription,

        changesContainer,

        warning,

        dialogActions

    );


    section.append(

        heading,

        description,

        versionInfo,

        message,

        toolbar,

        form,

        confirmationDialog

    );


    container.replaceChildren(section);



    // =============================================
    // GESTION DE VALORES
    // =============================================

    function getSettings() {

        const settings = {};


        for (const [key, , type] of NOTIFICATION_FIELDS) {

            const control = controls.get(key);


           settings[key] = type === "boolean"

                ? control.value === "true"

                : Number(control.value);

        }


        return settings;

    }


    function fillForm(settings) {

        for (const [key] of NOTIFICATION_FIELDS) {

            controls.get(key).value =
                String(settings[key]);

        }

    }


    function getChanges() {

        if (!loaded || !configuration) {

            return [];

        }


        const currentSettings = getSettings();


        return NOTIFICATION_FIELDS

            .filter(

                ([key]) =>
                    currentSettings[key]
                    !== configuration[key]

            )

            .map(

                ([key, label]) => ({

                    key,

                    label,

                    previous: configuration[key],

                    current: currentSettings[key]

                })

            );

    }


    function hasChanges() {

        return getChanges().length > 0;

    }


    function showMessage(text = "", isError = false) {

        message.textContent = text;


        message.className = isError

            ? "notification-message status-error"

            : "notification-message";

    }


    function updateStatus() {

        versionInfo.textContent = configuration.configured

            ? "Configuración guardada"

            : "Configuración inicial pendiente de guardar";

    }



    // =============================================
    // ESTADO DE LOS CONTROLES
    // =============================================

    function updateButtons() {

        const validationError = loaded

            ? validateNotificationSettings(getSettings())

            : null;


        setUnsavedChanges(
            loaded && hasChanges()
        );


        for (const control of controls.values()) {

            control.disabled = busy || !loaded;

        }


        defaultsButton.disabled = busy || !loaded;

        reloadButton.disabled = busy;

        backButton.disabled = busy;


        saveButton.disabled =

            busy

            || !loaded

            || Boolean(validationError);


        saveButton.textContent = busy

            ? "Procesando..."

            : "Guardar y continuar";

    }


    function confirmDiscard() {

        if (!hasChanges()) {

            return true;

        }


        return window.confirm(

            "Hay cambios sin guardar. ¿Deseas descartarlos?"

        );

    }



    // =============================================
    // OPERACIONES ASINCRONAS
    // =============================================

    async function performOperation(operation) {

        if (busy) {

            return;

        }


        busy = true;


        setOperationInProgress(true);


        updateButtons();


        try {

            await operation();

        } catch (error) {

            if (section.isConnected) {

                showMessage(

                    getNotificationSettingsErrorMessage(error),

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


    async function loadConfiguration() {

        await performOperation(async () => {

            const result =
                await getNotificationSettings(serviceId);


            if (!section.isConnected) {

                return;

            }


            configuration = result;


            fillForm(

                extractNotificationSettings(result)

            );


            loaded = true;


            updateStatus();


            showMessage();

        });

    }


    async function saveConfiguration(

        settings,

        confirmedChanges

    ) {

        await performOperation(async () => {

            const result = await saveNotificationSettings(

                serviceId,

                settings,

                configuration.updated_at,

                confirmedChanges

            );


            if (!section.isConnected) {

                return;

            }


            configuration = result;


            fillForm(

                extractNotificationSettings(result)

            );


            updateStatus();


            showMessage();


            setUnsavedChanges(false);


            setOperationInProgress(false);


            onContinue();

        });

    }



    // =============================================
    // CONFIRMACION DE MODIFICACIONES
    // =============================================

    function requestConfirmation(changes) {

        changesContainer.replaceChildren();


        let disabledCount = 0;


        for (const change of changes) {

            const row = createElement(

                "div",

                "notification-change-row"

            );


            const label = createElement(

                "strong",

                "",

                change.label

            );


            const values = createElement(

                "div",

                "notification-change-values"

            );


            values.append(

                createElement(

                    "span",

                    "",

                    formatValue(change.previous)

                ),

                createElement(

                    "span",

                    "",

                    "→"

                ),

                createElement(

                    "strong",

                    change.current === false
                        ? "status-error"
                        : "",

                    formatValue(change.current)

                )

            );


            if (

                change.previous === true

                && change.current === false

            ) {

                disabledCount++;

            }


            row.append(label, values);


            changesContainer.append(row);

        }


        warning.textContent = disabledCount > 0

            ? "Atención: los avisos o recordatorios desactivados dejarán de enviarse a sus destinatarios."

            : "Los cambios se aplicarán a todo el servicio.";


        if (typeof confirmationDialog.showModal === "function") {

            confirmationDialog.showModal();

        } else {

            const summary = changes.map(

                change =>

                    `${change.label}: `

                    + `${formatValue(change.previous)} → `

                    + formatValue(change.current)

            ).join("\n");


            if (window.confirm(

                summary

                + "\n\n"

                + warning.textContent

                + "\n\n¿Deseas guardar los cambios?"

            )) {

                void saveConfiguration(

                    getSettings(),

                    true

                );

            }

        }

    }



    // =============================================
    // EVENTOS
    // =============================================

    function handleInput() {

        const validationError =
            validateNotificationSettings(getSettings());


        showMessage(

            validationError || "",

            Boolean(validationError)

        );


        updateButtons();

    }


    form.addEventListener("input", handleInput);

    form.addEventListener("change", handleInput);


    defaultsButton.addEventListener("click", () => {

        if (busy || !loaded || !confirmDiscard()) {

            return;

        }


        fillForm(DEFAULT_NOTIFICATION_SETTINGS);


        showMessage();


        updateButtons();

    });


    reloadButton.addEventListener("click", () => {

        if (busy || !confirmDiscard()) {

            return;

        }


        void loadConfiguration();

    });


    backButton.addEventListener("click", () => {

        if (busy || !confirmDiscard()) {

            return;

        }


        setUnsavedChanges(false);


        setOperationInProgress(false);


        onBack();

    });


    cancelConfirmationButton.addEventListener(

        "click",

        () => confirmationDialog.close()

    );


    confirmButton.addEventListener("click", () => {

        if (busy || !loaded) {

            return;

        }


        confirmationDialog.close();


        void saveConfiguration(

            getSettings(),

            true

        );

    });


    form.addEventListener("submit", event => {

        event.preventDefault();


        if (busy || !loaded) {

            return;

        }


        const settings = getSettings();


        const validationError =
            validateNotificationSettings(settings);


        if (validationError) {

            showMessage(validationError, true);


            updateButtons();


            return;

        }


        const changes = getChanges();


        if (changes.length > 0) {

            requestConfirmation(changes);

            return;

        }


        void saveConfiguration(

            settings,

            false

        );

    });



    // =============================================
    // CARGA INICIAL
    // =============================================

    updateButtons();


    void loadConfiguration();

}
