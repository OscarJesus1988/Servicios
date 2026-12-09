import {

    GENERATION_WEEKDAYS,
    getGenerationSettings,
    saveGenerationSettings,
    validateGenerationSettings,
    getGenerationSettingsErrorMessage

} from "./generation-settings.js";


import {

    setUnsavedChanges,
    setOperationInProgress

} from "../navigation-state.js";



function createElement(
    tag,
    className = "",
    text = ""
) {

    const element =
        document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text) {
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



export function renderGenerationSettingsForm(

    container,
    serviceId,
    onBack,
    onContinue

) {

    let configuration = null;

    let loaded = false;

    let busy = false;



    // Contenedor principal

    const section = createElement(
        "section",
        "service-rules-section"
    );


    const heading = createElement(
        "h3",
        "",
        "Generación automática"
    );


    const description = createElement(
        "p",
        "",
        "Configura cuándo se prepararán las propuestas de nombramientos."
    );


    const status = createElement(
        "p",
        "service-rules-version"
    );


    const message = createElement("p");

    message.setAttribute("role", "status");

    message.setAttribute("aria-live", "polite");



    // Barra de herramientas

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



    // Formulario

    const form = createElement("form");

    form.noValidate = true;


    const fields = createElement(
        "div",
        "generation-settings-fields"
    );



    // Generacion automatica

    const automatic = createElement(
        "select"
    );


    for (const [value, text] of [

        ["true", "Sí"],
        ["false", "No"]

    ]) {

        const option =
            createElement("option", "", text);

        option.value = value;

        automatic.append(option);

    }



    // Dias de generacion

    const daysContainer = createElement(
        "fieldset",
        "generation-days"
    );


    const legend = createElement(
        "legend",
        "",
        "Días de generación"
    );


    daysContainer.append(legend);


    const dayControls = [];


    for (const [value, name] of
        GENERATION_WEEKDAYS
    ) {

        const label = createElement(
            "label",
            "generation-day"
        );


        const checkbox =
            createElement("input");

        checkbox.type = "checkbox";

        checkbox.value = String(value);


        label.append(

            checkbox,

            createElement(
                "span",
                "",
                name
            )

        );


        daysContainer.append(label);

        dayControls.push(checkbox);

    }



    // Hora

    const time = createElement("input");

    time.type = "time";

    time.step = "60";

    time.required = true;



    // Semanas

    const weeks = createElement("input");

    weeks.type = "number";

    weeks.min = "1";

    weeks.max = "52";

    weeks.step = "1";

    weeks.required = true;



    // Zona horaria

    const timezone = createElement(
        "span",
        "service-rule-fixed"
    );



    // Crear filas

    function addField(text, control) {

        const row = createElement(
            "div",
            "generation-settings-row"
        );


        const label = createElement(
            "label",
            "",
            text
        );


        label.append(control);

        row.append(label);

        fields.append(row);

    }


    addField(
        "Generación automática",
        automatic
    );


    fields.append(daysContainer);


    addField(
        "Hora de generación",
        time
    );


    addField(
        "Semanas de previsión",
        weeks
    );


    addField(
        "Zona horaria del servicio",
        timezone
    );



    // Normas fijas

    const fixedRules = createElement(
        "div",
        "generation-fixed-rules"
    );


    for (const text of [

        "Revisión administrativa antes de publicar: obligatoria.",

        "Generación manual: permitida.",

        "Cambios excepcionales de fecha y hora: permitidos."

    ]) {

        fixedRules.append(
            createElement("p", "", text)
        );

    }



    const explanation = createElement(
        "p",
        "",
        "La generación automática prepara propuestas. Los nombramientos solo se publicarán después de la autorización del administrador."
    );



    // Justificacion de modificaciones

    const reasonContainer = createElement(
        "label",
        "service-rules-reason",
        "Motivo de la modificación"
    );


    const reason = createElement("textarea");

    reason.maxLength = 1000;

    reason.rows = 3;

    reason.placeholder =
        "Explica por qué modificas la configuración.";


    reasonContainer.append(reason);

    reasonContainer.hidden = true;



    // Botones inferiores

    const actions = createElement(
        "div",
        "service-rules-toolbar"
    );


    const backButton = createButton(
        "Paso anterior"
    );


    const saveButton = createElement(
        "button",
        "",
        "Guardar y continuar"
    );

    saveButton.type = "submit";


    actions.append(
        backButton,
        saveButton
    );



    form.append(

        fields,

        fixedRules,

        explanation,

        reasonContainer,

        actions

    );


    section.append(

        heading,

        description,

        status,

        message,

        toolbar,

        form

    );


    container.replaceChildren(section);



    // Obtener valores del formulario

    function getSettings() {

        return {

            automatic_generation_enabled:
                automatic.value === "true",

            generation_weekdays:
                dayControls
                    .filter(control => control.checked)
                    .map(control => Number(control.value)),

            generation_time:
                time.value,

            forecast_weeks:
                weeks.valueAsNumber

        };

    }



    function comparableSettings(settings) {

        return JSON.stringify({

            automatic_generation_enabled:
                settings.automatic_generation_enabled,

            generation_weekdays:
                [...settings.generation_weekdays]
                    .sort((a, b) => a - b),

            generation_time:
                settings.generation_time,

            forecast_weeks:
                settings.forecast_weeks

        });

    }



    function hasChanges() {

        if (!loaded || !configuration) {
            return false;
        }


        return (

            comparableSettings(getSettings()) !==

            comparableSettings(configuration)

        );

    }



    function fillForm(settings) {

        automatic.value = String(
            settings.automatic_generation_enabled
        );


        for (const control of dayControls) {

            control.checked =
                settings.generation_weekdays.includes(
                    Number(control.value)
                );

        }


        time.value =
            settings.generation_time;


        weeks.value = String(
            settings.forecast_weeks
        );


        timezone.textContent =
            settings.timezone;


        reason.value = "";

    }



    function showMessage(text = "", isError = false) {

        message.textContent = text;

        message.style.color = isError
            ? "#b91c1c"
            : "";

    }



    function updateStatus() {

        status.textContent =
            configuration?.configured

                ? "Configuración guardada"

                : "Configuración pendiente de guardar";

    }



    // Control de cambios y botones

    function updateButtons() {

        const changed = hasChanges();


        setUnsavedChanges(changed);


        const requiresReason =
            loaded &&
            configuration?.configured &&
            changed;


        reasonContainer.hidden =
            !requiresReason;


        let valid = false;


        if (loaded) {

            try {

                validateGenerationSettings(
                    getSettings()
                );

                valid = true;

            } catch {

                valid = false;

            }

        }


        const controls = [

            automatic,

            ...dayControls,

            time,

            weeks,

            reason

        ];


        for (const control of controls) {

            control.disabled =
                busy || !loaded;

        }


        defaultsButton.disabled =
            busy || !loaded;


        reloadButton.disabled = busy;


        backButton.disabled = busy;


        saveButton.disabled =

            busy ||

            !loaded ||

            !valid ||

            (
                requiresReason &&
                !reason.value.trim()
            );


        saveButton.textContent = busy

            ? "Procesando..."

            : "Guardar y continuar";

    }



    function confirmDiscard() {

        return (

            !hasChanges() ||

            window.confirm(
                "Hay cambios sin guardar. ¿Quieres descartarlos?"
            )

        );

    }



    // Ejecutar operaciones protegidas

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

                    getGenerationSettingsErrorMessage(
                        error
                    ),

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



    // Cargar configuracion

    async function loadConfiguration() {

        await performOperation(async () => {

            showMessage(
                "Cargando configuración..."
            );


            const result =
                await getGenerationSettings(
                    serviceId
                );


            if (!section.isConnected) {
                return;
            }


            configuration = result;

            fillForm(configuration);

            loaded = true;

            updateStatus();

            showMessage();

        });

    }



    // Detectar cambios

    form.addEventListener("input", () => {

        showMessage();

        updateButtons();

    });


    form.addEventListener("change", () => {

        updateButtons();

    });



    // Valores predeterminados

    defaultsButton.addEventListener(
        "click",
        () => {

            if (busy || !loaded) {
                return;
            }


            if (!window.confirm(

                "¿Quieres cargar los valores predeterminados? No se guardarán hasta que pulses Guardar y continuar."

            )) {

                return;

            }


            fillForm({

                automatic_generation_enabled:
                    true,

                generation_weekdays:
                    [1, 5],

                generation_time:
                    "08:00",

                forecast_weeks:
                    3,

                timezone:
                    configuration.timezone

            });


            showMessage(
                "Valores predeterminados cargados."
            );


            updateButtons();

        }
    );



    // Actualizar configuracion

    reloadButton.addEventListener(
        "click",
        () => {

            if (
                busy ||
                !confirmDiscard()
            ) {

                return;

            }


            loadConfiguration();

        }
    );



    // Volver al paso anterior

    backButton.addEventListener(
        "click",
        () => {

            if (
                busy ||
                !confirmDiscard()
            ) {

                return;

            }


            setUnsavedChanges(false);

            setOperationInProgress(false);


            onBack();

        }
    );



    // Guardar y continuar

    form.addEventListener(
        "submit",
        event => {

            event.preventDefault();


            if (busy || !loaded) {
                return;
            }


            performOperation(async () => {

                const settings =
                    getSettings();


                validateGenerationSettings(
                    settings
                );


                const modificationReason =

                    !configuration.configured

                        ? "Configuración inicial de generación"

                        : reason.value.trim();


                if (

                    configuration.configured &&

                    hasChanges() &&

                    !modificationReason

                ) {

                    throw new Error(
                        "Debes indicar el motivo de la modificación."
                    );

                }


                const result =
                    await saveGenerationSettings(

                        serviceId,

                        settings,

                        configuration.updated_at,

                        modificationReason

                    );


                if (!section.isConnected) {
                    return;
                }


                configuration = result;


                fillForm(configuration);


                updateStatus();


                setUnsavedChanges(false);

                setOperationInProgress(false);


                onContinue();

            });

        }
    );



    updateButtons();

    loadConfiguration();

}
