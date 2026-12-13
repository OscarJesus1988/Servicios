import {

    INITIAL_COUNTER_FIELDS,

    INITIAL_PERSONNEL_GROUPS,

    getInitializationContext,

    prepareInitializationData,

    formatInitializationDate,

    parseInitializationDate,

    saveInitialization,

    validateInitializationPersonnel,

    getInitializationErrorMessage

} from "./initialization.js";


import {

    setUnsavedChanges,

    setOperationInProgress

} from "../navigation-state.js";


// =====================================================
// ELEMENTOS AUXILIARES
// =====================================================

function createElement(tag, className = "", text) {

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


function createOption(value, text) {

    const option = createElement("option", "", text);

    option.value = value;

    return option;

}


function createField(text, control) {

    const label = createElement(
        "label",
        "initialization-field"
    );

    label.append(
        createElement("span", "", text),
        control
    );

    return label;

}


// =====================================================
// FORMULARIO PRINCIPAL
// =====================================================

export function renderInitializationForm(

    container,

    serviceId,

    onBack,

    onContinue

) {

    let context = null;

    let initialData = null;

    let preparation = null;

    let selectedTypeId = null;

    let busy = false;

    let dirty = false;

    let loaded = false;


    const section = createElement(

        "section",

        "service-rules-section initialization-section"

    );


    const heading = createElement(

        "h2",

        "",

        "Inicialización del servicio"

    );


    const description = createElement(

        "p",

        "initialization-help",

        "Introduce la situación real del servicio en la fecha de inicio. Puedes guardar el borrador y continuar posteriormente."

    );


    const message = createElement(

        "p",

        "initialization-message"

    );

    message.setAttribute("role", "status");


    const warnings = createElement(

        "div",

        "initialization-warnings"

    );

    warnings.hidden = true;


    // =================================================
    // DATOS GENERALES
    // =================================================

    const generalPanel = createElement(

        "div",

        "initialization-panel"

    );


    const dateInput = createElement("input");

    dateInput.type = "datetime-local";

    dateInput.step = "60";


    const timezoneText = createElement(

        "p",

        "initialization-help"

    );


    const notesInput = createElement("textarea");

    notesInput.rows = 3;

    notesInput.maxLength = 5000;

    notesInput.placeholder =

        "Observaciones opcionales sobre la situación inicial";


    generalPanel.append(

        createElement("h3", "", "Datos generales"),

        createField("Fecha y hora de inicio", dateInput),

        timezoneText,

        createField("Observaciones", notesInput)

    );


    // =================================================
    // CONTADORES Y ROTACIONES
    // =================================================

    const personnelPanel = createElement(

        "div",

        "initialization-panel"

    );


    const typeTabs = createElement(

        "div",

        "initialization-tabs"

    );


    const typeContent = createElement(

        "div",

        "initialization-type-content"

    );


    personnelPanel.append(

        createElement(

            "h3",

            "",

            "Contadores y rotaciones"

        ),

        createElement(

            "p",

            "initialization-help",

            "Los datos son independientes para cada tipo de servicio y grupo de personal."

        ),

        typeTabs,

        typeContent

    );


    // =================================================
    // VALIDACION
    // =================================================

    const validationPanel = createElement(

        "div",

        "initialization-validation"

    );

    validationPanel.hidden = true;


    const pendingInformation = createElement(

        "p",

        "initialization-help",

        "Las deudas, deducciones y nombramientos anteriores se incorporarán en los siguientes bloques de inicialización."

    );


    // =================================================
    // BOTONES
    // =================================================

    const toolbar = createElement(

        "div",

        "initialization-toolbar"

    );


    const reloadButton = createButton(

        "Actualizar",

        "secondary-button"

    );


    const validateButton = createButton(

        "Comprobar datos",

        "secondary-button"

    );


    const saveButton = createButton(

        "Guardar borrador"

    );


    toolbar.append(

        reloadButton,

        validateButton,

        saveButton

    );


    const actions = createElement(

        "div",

        "initialization-actions"

    );


    const backButton = createButton(

        "Paso anterior",

        "secondary-button"

    );


    const continueButton = createButton(

        "Continuar"

    );


    actions.append(backButton, continueButton);


    section.append(

        heading,

        description,

        message,

        warnings,

        generalPanel,

        personnelPanel,

        validationPanel,

        pendingInformation,

        toolbar,

        actions

    );


    container.replaceChildren(section);


    // =================================================
    // ESTADO DEL FORMULARIO
    // =================================================

    function showMessage(text = "", error = false) {

        message.textContent = text;

        message.classList.toggle(

            "status-error",

            error

        );

    }


    function clearValidation() {

        validationPanel.hidden = true;

        validationPanel.replaceChildren();

    }


    function markDirty() {

        dirty = true;

        setUnsavedChanges(true);

        clearValidation();

        showMessage("Hay cambios pendientes de guardar.");

    }


    function updateButtons() {

        const editable =

            loaded && context?.editable && !busy;


        dateInput.disabled = !editable;

        notesInput.disabled = !editable;


        for (const control of typeContent.querySelectorAll(

            "input, select, button"

        )) {

            control.disabled = !editable;

        }


        for (const button of typeTabs.querySelectorAll(

            "button"

        )) {

            button.disabled = busy || !loaded;

        }


        reloadButton.disabled = busy;

        validateButton.disabled = !editable;

        saveButton.disabled = !editable;

        backButton.disabled = busy;


        // La activacion definitiva sigue pendiente.

        continueButton.disabled = true;

        continueButton.title =

            "Completa primero los bloques pendientes de inicialización.";

    }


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

                    getInitializationErrorMessage(error),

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


    // =================================================
    // AVISOS
    // =================================================

    function renderWarnings() {

        warnings.replaceChildren();


        const items = preparation?.warnings || [];


        warnings.hidden = items.length === 0;


        if (items.length === 0) {

            return;

        }


        warnings.append(

            createElement(

                "strong",

                "",

                "Datos que requieren revisión"

            )

        );


        const list = createElement("ul");


        for (const warning of items) {

            list.append(

                createElement("li", "", warning)

            );

        }


        warnings.append(list);

    }


    // =================================================
    // PESTAÑAS DE TIPOS DE SERVICIO
    // =================================================

    function renderTypeTabs() {

        typeTabs.replaceChildren();


        for (const type of context.service_types) {

            const button = createButton(

                type.name,

                "initialization-tab"

            );


            const selected = type.id === selectedTypeId;


            button.classList.toggle(

                "initialization-tab-active",

                selected

            );


            button.setAttribute(

                "aria-pressed",

                String(selected)

            );


            button.addEventListener("click", () => {

                if (busy) {

                    return;

                }


                selectedTypeId = type.id;

                renderTypeTabs();

                renderTypeContent();

                updateButtons();

            });


            typeTabs.append(button);

        }

    }


    // =================================================
    // TABLA DE CONTADORES
    // =================================================

    function renderCounters(members, typeId) {

        const wrapper = createElement(

            "div",

            "initialization-table-wrapper"

        );


        const table = createElement(

            "table",

            "initialization-table"

        );


        const head = createElement("thead");

        const headerRow = createElement("tr");


        for (const text of [

            "Antigüedad",

            "Identificador",

            "Realizados",

            "Reconocidos",

            "Pendientes",

            "Imaginaria"

        ]) {

            headerRow.append(

                createElement("th", "", text)

            );

        }


        head.append(headerRow);


        const body = createElement("tbody");


        for (const member of members) {

            const counter = initialData.counters.find(

                item =>

                    item.member_id === member.member_id &&

                    item.service_type_id === typeId

            );


            const row = createElement("tr");


            row.append(

                createElement(

                    "td",

                    "",

                    member.seniority

                ),

                createElement(

                    "td",

                    "initialization-identifier",

                    member.identifier

                )

            );


            for (const [field, label] of INITIAL_COUNTER_FIELDS) {

                const cell = createElement("td");

                const input = createElement("input");


                input.type = "number";

                input.min = "0";

                input.max = "2147483647";

                input.step = "1";

                input.value = counter[field] ?? "";


                input.setAttribute(

                    "aria-label",

                    `${label} de ${member.identifier}`

                );


                input.addEventListener("input", () => {

                    counter[field] =

                        input.value === "" ?

                            null :

                            input.valueAsNumber;


                    if (

                        counter[field] !== null &&

                        !Number.isFinite(counter[field])

                    ) {

                        counter[field] = null;

                    }


                    markDirty();

                });


                cell.append(input);

                row.append(cell);

            }


            const backupCell = createElement("td");

            const backupInput = createElement("input");


            backupInput.type = "checkbox";

            backupInput.checked =

                counter.backup_completed === true;


            backupInput.setAttribute(

                "aria-label",

                `Imaginaria realizada por ${member.identifier}`

            );


            backupInput.addEventListener("change", () => {

                counter.backup_completed =

                    backupInput.checked;


                markDirty();

            });


            backupCell.append(backupInput);

            row.append(backupCell);

            body.append(row);

        }


        table.append(head, body);

        wrapper.append(table);


        return wrapper;

    }


    // =================================================
    // ROTACION
    // =================================================

    function renderRotation(members, typeId, group) {

        const rotation = initialData.rotations.find(

            item =>

                item.service_type_id === typeId &&

                item.personnel_group === group

        );


        const panel = createElement(

            "div",

            "initialization-rotation"

        );


        const lastSelect = createElement("select");

        const nextSelect = createElement("select");


        lastSelect.append(

            createOption("", "Sin titular anterior")

        );


        nextSelect.append(

            createOption("", "Seleccionar trabajador")

        );


        for (const member of members) {

            const text =

                `${member.seniority}. ${member.identifier}`;


            lastSelect.append(

                createOption(member.member_id, text)

            );


            nextSelect.append(

                createOption(member.member_id, text)

            );

        }


        lastSelect.value =

            rotation.last_member_id ?? "";


        nextSelect.value =

            rotation.next_member_id ?? "";


        lastSelect.addEventListener("change", () => {

            rotation.last_member_id =

                lastSelect.value || null;


            markDirty();

        });


        nextSelect.addEventListener("change", () => {

            rotation.next_member_id =

                nextSelect.value || null;


            markDirty();

        });


        panel.append(

            createElement("h4", "", "Rotación inicial"),

            createField(

                "Último titular del orden natural",

                lastSelect

            ),

            createField(

                "Siguiente titular del orden natural",

                nextSelect

            ),

            createElement(

                "p",

                "initialization-help",

                "El siguiente titular del orden natural puede ser distinto del próximo nombramiento efectivo si existen recuperaciones, deducciones o intercambios."

            )

        );


        return panel;

    }


    // =================================================
    // MOSTRAR TIPO DE SERVICIO
    // =================================================

    function renderTypeContent() {

        typeContent.replaceChildren();


        if (!selectedTypeId) {

            typeContent.append(

                createElement(

                    "p",

                    "initialization-help",

                    "No hay tipos de servicio activos."

                )

            );

            return;

        }


        for (const [group, label] of INITIAL_PERSONNEL_GROUPS) {

            const members = context.personnel

                .filter(

                    member =>

                        member.personnel_group === group

                )

                .sort(

                    (a, b) => a.seniority - b.seniority

                );


            const groupPanel = createElement(

                "div",

                "initialization-group"

            );


            groupPanel.append(

                createElement("h3", "", label)

            );


            if (members.length === 0) {

                groupPanel.append(

                    createElement(

                        "p",

                        "initialization-help",

                        "No hay trabajadores activos en este grupo."

                    )

                );

            } else {

                groupPanel.append(

                    renderCounters(

                        members,

                        selectedTypeId

                    ),

                    renderRotation(

                        members,

                        selectedTypeId,

                        group

                    )

                );

            }


            typeContent.append(groupPanel);

        }

    }


    // =================================================
    // CARGAR DATOS
    // =================================================

    async function loadData() {

        const newContext =

            await getInitializationContext(serviceId);


        if (!section.isConnected) {

            return;

        }


        const newPreparation =

            prepareInitializationData(newContext);


        const newDate = formatInitializationDate(

            newContext.initialization.effective_at,

            newContext.timezone

        );


        context = newContext;

        preparation = newPreparation;

        initialData = preparation.data;


        dateInput.value = newDate;


        notesInput.value =

            context.initialization.administrator_notes || "";


        timezoneText.textContent =

            `Zona horaria: ${context.timezone}`;


        if (!context.service_types.some(

            type => type.id === selectedTypeId

        )) {

            selectedTypeId =

                context.service_types[0]?.id ?? null;

        }


        loaded = true;

        dirty = false;

        setUnsavedChanges(false);


        renderWarnings();

        renderTypeTabs();

        renderTypeContent();

        clearValidation();


        showMessage(

            context.initialization.configured ?

                "Borrador recuperado correctamente." :

                "Introduce los datos iniciales del servicio."

        );


        if (!context.editable) {

            showMessage(

                "Esta inicialización no se puede modificar."

            );

        }

    }


    // =================================================
    // GUARDAR
    // =================================================

    async function saveData() {

        const effectiveAt = parseInitializationDate(

            dateInput.value,

            context.timezone

        );


        if (

            preparation.removedCounters.length > 0 ||

            preparation.removedRotations.length > 0

        ) {

            const accepted = window.confirm(

                "Existen contadores o rotaciones de personal o tipos que ya no están activos.\n\n" +

                "Al guardar, estos datos dejarán de formar parte del borrador actual. Los cambios anteriores permanecerán en auditoría.\n\n" +

                "¿Quieres continuar?"

            );


            if (!accepted) {

                return;

            }

        }


        if (preparation.warnings.length > 0) {

            const accepted = window.confirm(

                "Hay datos que requieren revisión.\n\n" +

                "¿Confirmas que quieres guardar el borrador con la configuración actual?"

            );


            if (!accepted) {

                return;

            }

        }


        const result = await saveInitialization(

            context,

            effectiveAt,

            initialData,

            notesInput.value

        );


        if (!section.isConnected) {

            return;

        }


        context.initialization = result;


        preparation = {

            data: initialData,

            warnings: [],

            removedCounters: [],

            removedRotations: []

        };


        dirty = false;

        setUnsavedChanges(false);


        renderWarnings();


        showMessage(

            result.changed ?

                "Borrador guardado correctamente." :

                "No hay cambios nuevos que guardar."

        );

    }


    // =================================================
    // COMPROBAR DATOS
    // =================================================

    async function validateData() {

        parseInitializationDate(

            dateInput.value,

            context.timezone

        );


        const result =

            await validateInitializationPersonnel(

                serviceId,

                initialData

            );


        if (!section.isConnected) {

            return;

        }


        validationPanel.replaceChildren();

        validationPanel.hidden = false;


        validationPanel.classList.toggle(

            "initialization-validation-error",

            !result.valid

        );


        validationPanel.classList.toggle(

            "initialization-validation-success",

            result.valid

        );


        if (result.valid) {

            validationPanel.append(

                createElement(

                    "strong",

                    "",

                    "Contadores y rotaciones correctos."

                ),

                createElement(

                    "p",

                    "",

                    "Esta comprobación no activa el servicio ni sustituye la validación definitiva."

                )

            );

        } else {

            validationPanel.append(

                createElement(

                    "strong",

                    "",

                    "Debes revisar los siguientes datos:"

                )

            );


            const list = createElement("ul");


            for (const error of result.errors) {

                list.append(

                    createElement("li", "", error)

                );

            }


            validationPanel.append(list);

        }


        validationPanel.scrollIntoView({

            behavior: "smooth",

            block: "nearest"

        });

    }


    // =================================================
    // EVENTOS
    // =================================================

    dateInput.addEventListener("input", markDirty);

    notesInput.addEventListener("input", markDirty);


    reloadButton.addEventListener("click", () => {

        if (

            dirty &&

            !window.confirm(

                "Hay cambios sin guardar. ¿Quieres descartarlos y recuperar los datos guardados?"

            )

        ) {

            return;

        }


        void performOperation(loadData);

    });


    saveButton.addEventListener("click", () => {

        void performOperation(saveData);

    });


    validateButton.addEventListener("click", () => {

        void performOperation(validateData);

    });


    backButton.addEventListener("click", () => {

        if (busy) {

            return;

        }


        if (

            dirty &&

            !window.confirm(

                "Hay cambios sin guardar. ¿Quieres salir sin guardarlos?"

            )

        ) {

            return;

        }


        setUnsavedChanges(false);

        setOperationInProgress(false);

        onBack();

    });


    // =================================================
    // INICIO
    // =================================================

    updateButtons();

    void performOperation(loadData);

}
