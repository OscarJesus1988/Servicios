import {
    setUnsavedChanges,
    setOperationInProgress
} from "../navigation-state.js";

import {
    getDefaultServiceRules,
    getServiceRules,
    saveServiceRules,
    copyServiceRules,
    getRuleSourceServices,
    getServiceRulesErrorMessage
} from "./service-rules.js";

import {
    RULE_GROUPS,
    getRuleValue,
    setRuleValue,
    cloneRules,
    rulesAreEqual
} from "./service-rules-fields.js";


// Crear elementos HTML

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


// Crear botones

function createButton(text, handler, secondary = false) {

    const button = createElement(
        "button",
        secondary ? "secondary-button" : "",
        text
    );

    button.type = "button";

    button.addEventListener("click", handler);

    return button;
}


// Formulario principal

export function renderServiceRulesForm(
    container,
    serviceId,
    onBack,
    onContinue
) {

    let configuration = null;
    let workingRules = null;
    let busy = false;
    let loaded = false;
    let invalidFields = new Set();


    const section = createElement(
        "section",
        "service-rules-section"
    );

    const heading = createElement(
        "h2",
        "",
        "Normas de nombramiento"
    );

    const description = createElement(
        "p",
        "",
        "Configura las normas particulares de este servicio general."
    );

    const versionInfo = createElement(
        "p",
        "service-rules-version"
    );

    const message = createElement(
        "p",
        "service-form-message"
    );

    message.setAttribute("role", "status");
    message.setAttribute("aria-live", "polite");


    const toolbar = createElement(
        "div",
        "service-rules-toolbar"
    );

    const groupsContainer = createElement(
        "div",
        "service-rules-groups"
    );

    const copyContainer = createElement(
        "div",
        "service-rules-copy"
    );

    copyContainer.hidden = true;


    // Motivo de modificacion

    const reasonContainer = createElement(
        "div",
        "service-rules-reason"
    );

    const reasonLabel = createElement(
        "label",
        "",
        "Motivo de modificación"
    );

    const reasonInput = createElement(
        "textarea"
    );

    reasonInput.id = "service-rules-reason";
    reasonInput.maxLength = 1000;
    reasonInput.rows = 3;

    reasonInput.placeholder =
        "Explica el motivo de los cambios realizados.";

    reasonLabel.htmlFor = reasonInput.id;

    reasonInput.addEventListener(
        "input",
        updateButtons
    );

    reasonContainer.append(
        reasonLabel,
        reasonInput
    );


    // Mostrar mensajes

    function showMessage(text, isError = false) {

        message.textContent = text;

        message.className = isError
            ? "service-form-message status-error"
            : "service-form-message status-success";
    }


    // Detectar cambios pendientes

    function hasUnsavedChanges() {

        if (!configuration || !workingRules) {
            return false;
        }

        return invalidFields.size > 0 ||
            !rulesAreEqual(
                configuration.rules,
                workingRules
            );
    }


    // Actualizar informacion de version

    function updateVersionInfo() {

        if (!configuration) {

            versionInfo.textContent =
                "Cargando configuración...";

            return;
        }

        if (!configuration.configured) {

            versionInfo.textContent =
                "Normas todavía sin guardar. " +
                "Se muestran los valores predeterminados.";

        } else {

            versionInfo.textContent =
                `Versión guardada: ${configuration.version}`;
        }

        if (hasUnsavedChanges()) {

            versionInfo.textContent +=
                " · Cambios pendientes de guardar";
        }
    }


    // Actualizar disponibilidad de controles

    function updateButtons() {

        const changed = hasUnsavedChanges();

        setUnsavedChanges(changed);

        const reasonRequired =
            configuration?.configured && changed;

        const validReason =
            !reasonRequired ||
            reasonInput.value.trim().length > 0;

        section.querySelectorAll(
            "input, select, textarea, button"
        ).forEach(control => {

            control.disabled = busy || !loaded;
        });

        backButton.disabled = busy;

        reloadButton.disabled = busy;

        reasonContainer.hidden =
            !configuration?.configured || !changed;

        saveButton.disabled =
            busy ||
            !loaded ||
            invalidFields.size > 0 ||
            !validReason;

        updateVersionInfo();
    }


    // Modificar una norma

    function changeRule(path, value) {

        if (busy || !loaded) return;

        setRuleValue(
            workingRules,
            path,
            value
        );

        updateButtons();
    }


    // Crear campo individual

    function createRuleField(field) {

        const [
            path,
            labelText,
            type,
            minimum,
            maximum,
            unit,
            zeroLabel,
            multiplier = 1
        ] = field;

        const value = getRuleValue(
            workingRules,
            path
        );

        const wrapper = createElement(
            "div",
            "service-rule-field"
        );

        const label = createElement(
            "label",
            "service-rule-label",
            labelText
        );

        const fieldId =
            "rule-" + path.replaceAll(".", "-");


               // Garantias obligatorias

        if (type === "fixed") {

            const expectedValue = minimum;

            const valid =
                value === expectedValue;

            const fixedValue = createElement(
                "span",
                "service-rule-fixed",
                expectedValue
                    ? "Sí · Norma fija"
                    : "No · Norma fija"
            );

            if (!valid) {

                invalidFields.add(path);

                fixedValue.textContent =
                    "Configuración incompatible";

                fixedValue.style.color =
                    "#b91c1c";
            }

            wrapper.append(
                label,
                fixedValue
            );

            return wrapper;
        }

        // Opciones Si / No

        if (type === "boolean") {

            const select = createElement("select");

            select.id = fieldId;

            label.htmlFor = fieldId;

            [
                ["true", "Sí"],
                ["false", "No"]
            ].forEach(([optionValue, text]) => {

                const option = createElement(
                    "option",
                    "",
                    text
                );

                option.value = optionValue;

                select.appendChild(option);
            });

            select.value = String(value);

            select.addEventListener(
                "change",
                () => changeRule(
                    path,
                    select.value === "true"
                )
            );

            wrapper.append(label, select);

            return wrapper;
        }


        // Opciones multiples

        if (type === "select") {

            const select = createElement("select");

            select.id = fieldId;

            label.htmlFor = fieldId;

            minimum.forEach(([optionValue, text]) => {

                const option = createElement(
                    "option",
                    "",
                    text
                );

                option.value = optionValue;

                select.appendChild(option);
            });

            select.value = value;

            select.addEventListener(
                "change",
                () => changeRule(
                    path,
                    select.value
                )
            );

            wrapper.append(label, select);

            return wrapper;
        }


        // Campos numericos

        if (type === "number") {

            const controls = createElement(
                "div",
                "service-rule-number-controls"
            );

            const numberContainer = createElement(
                "div",
                "service-rule-number"
            );

            const input = createElement("input");

            input.type = "number";
            input.id = fieldId;
            input.min = String(minimum);
            input.max = String(maximum);
            input.step = "1";
            input.required = true;

            input.value = String(
                zeroLabel && value === 0
                ? Math.max(1, minimum)
                : value / multiplier
            );

            const unitLabel = createElement(
                "span",
                "",
                unit ?? ""
            );

            const errorText = createElement(
                "small",
                "service-rule-error"
            );

            numberContainer.append(
                input,
                unitLabel
            );


            function validateNumber() {

                const number = input.valueAsNumber;

                const valid =
                    input.value !== "" &&
                    Number.isInteger(number) &&
                    input.checkValidity();

                if (!valid) {

                    invalidFields.add(path);

                    errorText.textContent =
                        `Introduce un número entero entre ` +
                        `${input.min} y ${input.max}.`;

                    input.setAttribute(
                        "aria-invalid",
                        "true"
                    );

                    updateButtons();

                    return;
                }

                invalidFields.delete(path);

                errorText.textContent = "";

                input.removeAttribute("aria-invalid");

                changeRule(path, number * multiplier);
            }


            input.addEventListener(
                "input",
                validateNumber
            );


            // Valores especiales representados con cero

            if (zeroLabel) {

                const mode = createElement("select");

                mode.id = fieldId + "-mode";

                label.htmlFor = mode.id;

                const unlimitedOption = createElement(
                    "option",
                    "",
                    zeroLabel
                );

                unlimitedOption.value = "unlimited";

                const limitedOption = createElement(
                    "option",
                    "",
                    "Establecer valor"
                );

                limitedOption.value = "limited";

                mode.append(
                    unlimitedOption,
                    limitedOption
                );

                mode.value = value === 0
                    ? "unlimited"
                    : "limited";

                input.min = String(
                    Math.max(1, minimum)
                );

                numberContainer.hidden =
                    mode.value === "unlimited";

                mode.addEventListener(
                    "change",
                    () => {

                        const unlimited =
                            mode.value === "unlimited";

                        numberContainer.hidden =
                            unlimited;

                        if (unlimited) {

                            invalidFields.delete(path);

                            errorText.textContent = "";

                            input.removeAttribute(
                                "aria-invalid"
                            );

                            changeRule(path, 0);

                        } else {

                            validateNumber();
                        }
                    }
                );

                controls.appendChild(mode);

            } else {

                label.htmlFor = fieldId;
            }

            controls.append(
                numberContainer,
                errorText
            );

            wrapper.append(
                label,
                controls
            );

            return wrapper;
        }

        throw new Error(
            `Tipo de campo desconocido: ${type}`
        );
    }


    // Generar los ocho apartados

    function renderGroups() {

        groupsContainer.replaceChildren();

        invalidFields.clear();

        RULE_GROUPS.forEach(group => {

            const details = createElement(
                "details",
                "service-rule-group"
            );

            const summary = createElement(
                "summary",
                "",
                group.title
            );

            const fields = createElement(
                "div",
                "service-rule-fields"
            );

            group.fields.forEach(field => {

                fields.appendChild(
                    createRuleField(field)
                );
            });

            details.append(
                summary,
                fields
            );

            groupsContainer.appendChild(details);
        });

        updateButtons();
    }


    // Ejecutar operaciones sin duplicidades

    async function performOperation(operation) {

        if (busy) return;

        busy = true;

        setOperationInProgress(true);

        updateButtons();

        try {

            await operation();

        } catch (error) {

            if (section.isConnected) {

                showMessage(
                    getServiceRulesErrorMessage(error),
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


    // Cargar configuracion guardada

    async function loadConfiguration() {

        await performOperation(async () => {

            loaded = false;

            updateButtons();

            showMessage("Cargando normas...");

            const result = await getServiceRules(
                serviceId
            );

            if (!section.isConnected) return;

            configuration = result;

            workingRules = cloneRules(
                result.rules
            );

            reasonInput.value = "";

            copyContainer.hidden = true;

            loaded = true;

            renderGroups();

            showMessage("");
        });
    }


    // Cargar normas predeterminadas sin guardar

    const defaultsButton = createButton(

        "Cargar normas predeterminadas",

        async () => {

            if (busy || !loaded) return;

            if (!window.confirm(
                "Se sustituirá la configuración mostrada " +
                "por las normas predeterminadas. " +
                "No se guardarán hasta que pulses " +
                "Guardar y continuar. ¿Continuar?"
            )) {
                return;
            }

            await performOperation(async () => {

                const rules =
                    await getDefaultServiceRules();

                if (!section.isConnected) return;

                workingRules = cloneRules(rules);

                reasonInput.value = "";

                renderGroups();

                showMessage(
                    "Normas predeterminadas cargadas. " +
                    "Pendientes de guardar."
                );
            });
        },

        true
    );


    // Seleccionar servicio de origen

    const copyButton = createButton(

        "Copiar normas de otro servicio",

        async () => {

            if (busy || !loaded) return;

            await performOperation(async () => {

                const sources =
                    await getRuleSourceServices(
                        serviceId
                    );

                if (!section.isConnected) return;

                copyContainer.replaceChildren();

                copyContainer.hidden = false;

                if (sources.length === 0) {

                    copyContainer.appendChild(

                        createElement(
                            "p",
                            "",
                            "No hay otros servicios con " +
                            "normas guardadas."
                        )
                    );

                    return;
                }

                const sourceLabel = createElement(
                    "label",
                    "",
                    "Servicio de origen"
                );

                const sourceSelect = createElement(
                    "select"
                );

                sourceSelect.id =
                    "service-rules-copy-source";

                sourceLabel.htmlFor =
                    sourceSelect.id;

                sources.forEach(source => {

                    const option = createElement(
                        "option",
                        "",
                        `${source.name} · Versión ${source.version}`
                    );

                    option.value = source.id;

                    sourceSelect.appendChild(option);
                });


                const confirmCopyButton = createButton(

                    "Copiar y guardar",

                    async () => {

                        if (busy || !loaded) return;

                        const source = sources.find(
                            item =>
                                item.id === sourceSelect.value
                        );

                        if (!source) return;

                        if (!window.confirm(
                            `¿Copiar las normas de "${source.name}"? ` +
                            "Se guardarán directamente en este servicio " +
                            "y se descartarán los cambios pendientes. " +
                            "No se copiarán trabajadores ni nombramientos."
                        )) {
                            return;
                        }

                        await performOperation(async () => {

                            const result =
                                await copyServiceRules(

                                    source.id,
                                    serviceId,
                                    source.version,
                                    configuration.version
                                );

                            if (!section.isConnected) return;

                            configuration = result;

                            workingRules = cloneRules(
                                result.rules
                            );

                            reasonInput.value = "";

                            copyContainer.hidden = true;

                            renderGroups();

                            showMessage(

                                result.changed

                                    ? "Normas copiadas y guardadas correctamente."

                                    : "Las normas ya eran idénticas."
                            );
                        });
                    }
                );


                const cancelCopyButton = createButton(

                    "Cancelar",

                    () => {

                        copyContainer.hidden = true;
                    },

                    true
                );

                copyContainer.append(

                    sourceLabel,
                    sourceSelect,
                    confirmCopyButton,
                    cancelCopyButton
                );
            });
        },

        true
    );


    // Recargar configuracion

    const reloadButton = createButton(

        "Actualizar configuración",

        async () => {

            if (busy) return;

            if (
                hasUnsavedChanges() &&
                !window.confirm(
                    "Se perderán los cambios pendientes. " +
                    "¿Actualizar la configuración?"
                )
            ) {
                return;
            }

            await loadConfiguration();
        },

        true
    );


    toolbar.append(
        defaultsButton,
        copyButton,
        reloadButton
    );


    // Navegacion

    const navigation = createElement(
        "div",
        "service-form-actions"
    );

    const backButton = createButton(

        "Paso anterior",

        () => {

            if (busy) return;

            if (
                hasUnsavedChanges() &&
                !window.confirm(
                    "Hay cambios sin guardar. " +
                    "¿Volver al paso anterior?"
                )
            ) {
                return;
            }

            onBack();
        },

        true
    );


    // Guardar y continuar

    const saveButton = createButton(

        "Guardar y continuar",

        async () => {

            if (
                busy ||
                !loaded ||
                invalidFields.size > 0
            ) {
                return;
            }

            const changed = hasUnsavedChanges();

            const reason =
                configuration.configured

                    ? reasonInput.value.trim()

                    : "Configuración inicial de normas";

            if (
                configuration.configured &&
                changed &&
                !reason
            ) {

                showMessage(
                    "Debes indicar el motivo de modificación.",
                    true
                );

                return;
            }

            await performOperation(async () => {

                showMessage("Guardando normas...");

                const result = await saveServiceRules(

                    serviceId,
                    cloneRules(workingRules),
                    configuration.version,
                    reason
                );

                if (!section.isConnected) return;

                configuration = result;

                workingRules = cloneRules(
                    result.rules
                );

                reasonInput.value = "";

                showMessage(
                    "Normas guardadas correctamente."
                );

                setUnsavedChanges(false);
                setOperationInProgress(false);
                
                onContinue();
            });
        }
    );


    navigation.append(
        backButton,
        saveButton
    );


    // Montar formulario

    section.append(

        heading,
        description,
        versionInfo,
        toolbar,
        copyContainer,
        message,
        groupsContainer,
        reasonContainer,
        navigation
    );

    container.replaceChildren(section);

    updateButtons();

    loadConfiguration();
}
