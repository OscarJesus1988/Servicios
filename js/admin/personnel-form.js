import {

    PERSONNEL_GROUPS,

    validateIdentifier,

    getServicePersonnel,

    getAvailableWorkers,

    addServicePersonnel,

    renameWorker,

    moveServiceMember,

       removeServiceMember,

    reinstateServiceMember,

    getPersonnelErrorMessage

} from "./personnel.js";


import {

    setUnsavedChanges,

    setOperationInProgress

} from "../navigation-state.js";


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

    option.value = String(value);

    return option;

}


function createField(labelText, control) {

    const label = createElement(

        "label",

        "personnel-field"

    );

    label.append(

        createElement("span", "", labelText),

        control

    );

    return label;

}


export function renderPersonnelForm(

    container,

    serviceId,

    onBack,

    onContinue

) {

    let personnel = [];

    let availableWorkers = [];

    let loaded = false;

    let busy = false;

    let editing = false;

    let showInactive = false;


    // =============================================
    // ESTRUCTURA PRINCIPAL
    // =============================================

    const section = createElement(

        "section",

        "service-rules-section personnel-section"

    );

    const heading = createElement(

        "h2",

        "",

        "Personal del servicio"

    );

    const description = createElement(

        "p",

        "personnel-description",

        "Gestiona los trabajadores y su orden de antigüedad. La posición 1 corresponde al trabajador más antiguo."

    );

    const message = createElement(

        "p",

        "personnel-message"

    );

    message.setAttribute("role", "status");


    // =============================================
    // RESUMEN DE PERSONAL
    // =============================================

    const summary = createElement(

        "div",

        "personnel-summary"

    );

    const ordinaryCount = createElement(

        "strong",

        "",

        "0"

    );

    const extraordinaryCount = createElement(

        "strong",

        "",

        "0"

    );

    for (const [label, count] of [

        ["Ordinarios", ordinaryCount],

        ["Extraordinarios", extraordinaryCount]

    ]) {

        const card = createElement(

            "div",

            "personnel-summary-card"

        );

        card.append(

            createElement("span", "", label),

            count

        );

        summary.append(card);

    }


    // =============================================
    // BARRA DE HERRAMIENTAS
    // =============================================

    const toolbar = createElement(

        "div",

        "service-rules-toolbar"

    );

    const addButton = createButton(

        "Añadir trabajador"

    );

    const batchButton = createButton(

        "Añadir varios"

    );

    const existingButton = createButton(

        "Incorporar existente"

    );

    const reloadButton = createButton(

        "Actualizar"

    );

    toolbar.append(

        addButton,

        batchButton,

        existingButton,

        reloadButton

    );


    // =============================================
    // EDITOR DE TRABAJADORES
    // =============================================

    const editor = createElement(

        "div",

        "personnel-editor"

    );

    editor.hidden = true;


    // =============================================
    // LISTADOS
    // =============================================

    const lists = createElement(

        "div",

        "personnel-lists"

    );

    const inactiveCheckbox = createElement("input");

    inactiveCheckbox.type = "checkbox";

    const inactiveLabel = createElement(

        "label",

        "personnel-inactive-toggle"

    );

    inactiveLabel.append(

        inactiveCheckbox,

        createElement(

            "span",

            "",

            "Mostrar trabajadores dados de baja"

        )

    );


    // =============================================
    // NAVEGACION
    // =============================================

    const actions = createElement(

        "div",

        "personnel-actions"

    );

    const backButton = createButton(

        "Paso anterior",

        "secondary-button"

    );

    const continueButton = createButton(

        "Continuar"

    );

    actions.append(

        backButton,

        continueButton

    );

    section.append(

        heading,

        description,

        message,

        summary,

        toolbar,

        editor,

        inactiveLabel,

        lists,

        actions

    );

    container.replaceChildren(section);


    // =============================================
    // ESTADO Y OPERACIONES
    // =============================================

    function showMessage(text = "", isError = false) {

        message.textContent = text;

        message.className = isError

            ? "personnel-message status-error"

            : "personnel-message";

    }


    function getActiveMembers(group) {

        return personnel

            .filter(member =>

                member.active

                && member.personnel_group === group

            )

            .sort((a, b) => a.seniority - b.seniority);

    }


    function updateButtons() {

        const locked = busy || !loaded;

        addButton.disabled = locked || editing;

        batchButton.disabled = locked || editing;

        existingButton.disabled =

            locked

            || editing

            || availableWorkers.length === 0;

        reloadButton.disabled = busy || editing;

        inactiveCheckbox.disabled = busy || editing;

        backButton.disabled = busy;

        continueButton.disabled =

            locked

            || editing

            || !personnel.some(member => member.active);

        for (const control of editor.querySelectorAll(

            "input, select, textarea, button"

        )) {

            control.disabled = busy;

        }

        for (const button of lists.querySelectorAll("button")) {

            button.disabled = locked || editing;

        }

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

                    getPersonnelErrorMessage(error),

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


    async function refreshData() {

        const [members, workers] = await Promise.all([

            getServicePersonnel(serviceId),

            getAvailableWorkers(serviceId)

        ]);

        if (!section.isConnected) {

            return;

        }

        personnel = members;

        availableWorkers = workers;

        loaded = true;

        renderLists();

    }


    function closeEditor() {

        editing = false;

        editor.hidden = true;

        editor.replaceChildren();

        setUnsavedChanges(false);

        updateButtons();

    }


    function openEditor(title) {

        if (busy || !loaded || editing) {

            return false;

        }

        editing = true;

        editor.hidden = false;

        editor.replaceChildren(

            createElement("h3", "", title)

        );

        showMessage();

        setUnsavedChanges(true);

        updateButtons();

        return true;

    }


    function confirmDiscard() {

        return !editing || window.confirm(

            "Hay una operación de personal sin terminar. ¿Deseas descartarla?"

        );

    }


    async function finishMutation(text) {

        if (!section.isConnected) {

            return;

        }

        closeEditor();

        loaded = false;

        updateButtons();

        try {

            await refreshData();

            if (section.isConnected) {

                showMessage(text);

            }

        } catch (error) {

            if (section.isConnected) {

                showMessage(

                    "La operación se ha guardado, pero no se ha podido actualizar el listado. Pulsa Actualizar.",

                    true

                );

            }

        }

    }


    function createEditorActions(form, submitText) {

        const buttons = createElement(

            "div",

            "personnel-actions"

        );

        const cancel = createButton(

            "Cancelar",

            "secondary-button"

        );

        const submit = createButton(submitText);

        submit.type = "submit";

        cancel.addEventListener("click", () => {

            if (!busy && confirmDiscard()) {

                closeEditor();

                showMessage();

            }

        });

        buttons.append(cancel, submit);

        form.append(buttons);

    }


    // =============================================
    // RENDERIZAR LISTADOS
    // =============================================

    function renderLists() {

        lists.replaceChildren();

        ordinaryCount.textContent =

            String(getActiveMembers("ordinary").length);

        extraordinaryCount.textContent =

            String(getActiveMembers("extraordinary").length);

        for (const [group, label] of PERSONNEL_GROUPS) {

            const groupSection = createElement(

                "section",

                "personnel-group"

            );

            groupSection.append(

                createElement(

                    "h3",

                    "",

                    `Personal ${label.toLowerCase()}`

                )

            );

            const members = personnel

                .filter(member =>

                    member.personnel_group === group

                    && (member.active || showInactive)

                )

                .sort((a, b) =>

                    Number(b.active) - Number(a.active)

                    || a.seniority - b.seniority

                );

            if (members.length === 0) {

                groupSection.append(

                    createElement(

                        "p",

                        "personnel-empty",

                        "No hay trabajadores en este grupo."

                    )

                );

            } else {

                const tableWrapper = createElement(

                    "div",

                    "personnel-table-wrapper"

                );

                const table = createElement(

                    "table",

                    "personnel-table"

                );

                const head = createElement("thead");

                const headRow = createElement("tr");

                for (const title of [

                    "Antigüedad",

                    "Identificador",

                    "Estado",

                    "Acciones"

                ]) {

                    const th = createElement("th", "", title);

                    th.scope = "col";

                    headRow.append(th);

                }

                head.append(headRow);

                const body = createElement("tbody");

                for (const member of members) {

                    const row = createElement(

                        "tr",

                        member.active ? "" : "personnel-inactive-row"

                    );

                    const seniority = createElement(

                        "td",

                        "",

                        member.active

                            ? String(member.seniority)

                            : "—"

                    );

                    const identifier = createElement(

                        "td",

                        "personnel-identifier",

                        member.identifier

                    );

                    const state = createElement("td");

                    state.append(

                        createElement(

                            "span",

                            member.active

                                ? "personnel-state-active"

                                : "personnel-state-inactive",

                            member.active

                                ? "Activo"

                                : "Baja"

                        )

                    );

                    const operations = createElement("td");

                    const operationButtons = createElement(

                        "div",

                        "personnel-row-actions"

                    );

                    if (member.active) {

                        const rename = createButton(

                            "Identificador",

                            "secondary-button"

                        );

                        const move = createButton(

                            "Antigüedad",

                            "secondary-button"

                        );

                        const remove = createButton(

                            "Baja",

                            "personnel-danger-button"

                        );

                        rename.addEventListener(

                            "click",

                            () => showRenameEditor(member)

                        );

                        move.addEventListener(

                            "click",

                            () => showMoveEditor(member)

                        );

                        remove.addEventListener(

                            "click",

                            () => requestRemoval(member)

                        );

                        operationButtons.append(

                            rename,

                            move,

                            remove

                        );

                    } else {

    if (member.worker_active) {

        const reinstate = createButton(

            "Reincorporar",

            "secondary-button"

        );

        reinstate.addEventListener(

            "click",

            () => showReinstateEditor(member)

        );

        operationButtons.append(reinstate);

    } else {

        operationButtons.append(

            createElement(

                "span",

                "personnel-empty",

                "Trabajador desactivado globalmente"

            )

        );

    }

}

                    operations.append(operationButtons);

                    row.append(

                        seniority,

                        identifier,

                        state,

                        operations

                    );

                    body.append(row);

                }

                table.append(head, body);

                tableWrapper.append(table);

                groupSection.append(tableWrapper);

            }

            lists.append(groupSection);

        }

        updateButtons();

    }


    // =============================================
    // INCORPORAR PERSONAL
    // =============================================

    function showAddEditor(mode) {

        const titles = {

            single: "Añadir trabajador",

            batch: "Añadir varios trabajadores",

            existing: "Incorporar trabajador existente"

        };

        if (!openEditor(titles[mode])) {

            return;

        }

        const form = createElement("form");

        const groupSelect = createElement("select");

        for (const [value, label] of PERSONNEL_GROUPS) {

            groupSelect.append(

                createOption(value, label)

            );

        }

        const senioritySelect = createElement("select");

        function updatePositions() {

            senioritySelect.replaceChildren();

            const size =

                getActiveMembers(groupSelect.value).length;

            for (let position = 1; position <= size + 1; position++) {

                senioritySelect.append(

                    createOption(

                        position,

                        position === size + 1

                            ? `${position} — Al final del grupo`

                            : String(position)

                    )

                );

            }

            senioritySelect.value = String(size + 1);

        }

        groupSelect.addEventListener(

            "change",

            updatePositions

        );

        updatePositions();

        let identifierControl;

        if (mode === "existing") {

            identifierControl = createElement("select");

            for (const worker of availableWorkers) {

                identifierControl.append(

                    createOption(

                        worker.identifier,

                        worker.identifier

                    )

                );

            }

        } else if (mode === "batch") {

            identifierControl = createElement("textarea");

            identifierControl.rows = 7;

            identifierControl.required = true;

            identifierControl.placeholder =

                "ORD-1\nORD-2\nORD-3";

        } else {

            identifierControl = createElement("input");

            identifierControl.type = "text";

            identifierControl.maxLength = 100;

            identifierControl.required = true;

            identifierControl.placeholder = "Ejemplo: ORD-1";

        }

        form.append(

            createField("Grupo", groupSelect),

            createField("Posición inicial", senioritySelect),

            createField(

                mode === "batch"

                    ? "Identificadores, uno por línea"

                    : "Identificador",

                identifierControl

            ),

            createElement(

                "p",

                "personnel-help",

                "Si un identificador ya existe en otro servicio, se reutilizará el trabajador. Los identificadores no cambian al reorganizar la antigüedad."

            )

        );

        if (mode === "batch") {

            form.append(

                createElement(

                    "p",

                    "personnel-help",

                    "Introduce los identificadores del más antiguo al más moderno."

                )

            );

        }

        createEditorActions(form, "Incorporar");

        form.addEventListener("submit", event => {

            event.preventDefault();

            if (busy) {

                return;

            }

            const identifiers = mode === "batch"

                ? identifierControl.value

                    .split(/\r?\n/)

                    .map(value => value.trim())

                    .filter(Boolean)

                : [identifierControl.value.trim()];

            const group = groupSelect.value;

            const position = Number(senioritySelect.value);

            if (identifiers.length === 0) {

                showMessage(

                    "Introduce al menos un identificador.",

                    true

                );

                return;

            }

            for (const identifier of identifiers) {

                const error = validateIdentifier(identifier);

                if (error) {

                    showMessage(error, true);

                    return;

                }

            }

            const existing = identifiers.filter(identifier =>

                availableWorkers.some(worker =>

                    worker.identifier.trim().toLowerCase()

                    === identifier.toLowerCase()

                )

            );

            const warning = existing.length

                ? `\n\nSe reutilizarán trabajadores existentes:\n${existing.join(", ")}`

                : "";

            if (!window.confirm(

                `Se incorporarán ${identifiers.length} trabajadores a partir de la posición ${position}.`

                + "\nSe reorganizará automáticamente la antigüedad."

                + warning

                + "\n\n¿Deseas continuar?"

            )) {

                return;

            }

            void performOperation(async () => {

                const result = await addServicePersonnel(

                    serviceId,

                    group,

                    identifiers,

                    position

                );

                await finishMutation(

                    `Trabajadores incorporados: ${result.added_count}.`

                );

            });

        });

        editor.append(form);

        updateButtons();

        editor.scrollIntoView({

            behavior: "smooth",

            block: "nearest"

        });

    }


    // =============================================
    // MODIFICAR IDENTIFICADOR
    // =============================================

    function showRenameEditor(member) {

        if (!openEditor("Modificar identificador")) {

            return;

        }

        const form = createElement("form");

        const input = createElement("input");

        input.type = "text";

        input.required = true;

        input.maxLength = 100;

        input.value = member.identifier;

        form.append(

            createField("Identificador global", input),

            createElement(

                "p",

                "personnel-help",

                "El cambio se aplicará a todos los servicios a los que pertenezca este trabajador."

            )

        );

        createEditorActions(form, "Guardar identificador");

        form.addEventListener("submit", event => {

            event.preventDefault();

            if (busy) {

                return;

            }

            const value = input.value.trim();

            const error = validateIdentifier(value);

            if (error) {

                showMessage(error, true);

                return;

            }

            if (value === member.identifier) {

                closeEditor();

                return;

            }

            if (!window.confirm(

                `Cambiar ${member.identifier} por ${value} en todos los servicios.\n\n¿Confirmas el cambio?`

            )) {

                return;

            }

            void performOperation(async () => {

                await renameWorker(

                    member.worker_id,

                    value,

                    member.identifier

                );

                await finishMutation(

                    "Identificador actualizado correctamente."

                );

            });

        });

        editor.append(form);

        updateButtons();

        editor.scrollIntoView({

            behavior: "smooth",

            block: "nearest"

        });

    }


    // =============================================
    // MODIFICAR ANTIGUEDAD
    // =============================================

    function showMoveEditor(member) {

        if (!openEditor("Modificar antigüedad")) {

            return;

        }

        const form = createElement("form");

        const select = createElement("select");

        const members =

            getActiveMembers(member.personnel_group);

        for (let position = 1; position <= members.length; position++) {

            select.append(

                createOption(position, position)

            );

        }

        select.value = String(member.seniority);

        const preview = createElement(

            "div",

            "personnel-order-preview"

        );

        function updatePreview() {

            const ordered = members.filter(

                item => item.member_id !== member.member_id

            );

            ordered.splice(

                Number(select.value) - 1,

                0,

                member

            );

            preview.replaceChildren(

                createElement("strong", "", "Nuevo orden")

            );

            const list = createElement("ol");

            for (const item of ordered) {

                list.append(

                    createElement(

                        "li",

                        item.member_id === member.member_id

                            ? "personnel-highlight"

                            : "",

                        item.identifier

                    )

                );

            }

            preview.append(list);

        }

        select.addEventListener(

            "change",

            updatePreview

        );

        updatePreview();

        form.append(

            createElement(

                "p",

                "",

                `Trabajador: ${member.identifier}`

            ),

            createField("Nueva posición", select),

            preview

        );

        createEditorActions(form, "Guardar antigüedad");

        form.addEventListener("submit", event => {

            event.preventDefault();

            if (busy) {

                return;

            }

            const position = Number(select.value);

            if (position === member.seniority) {

                closeEditor();

                return;

            }

            if (!window.confirm(

                `Mover ${member.identifier} de la posición ${member.seniority} a la posición ${position}.\n\nSe reorganizará el grupo automáticamente. ¿Confirmas el cambio?`

            )) {

                return;

            }

            void performOperation(async () => {

                await moveServiceMember(

                    serviceId,

                    member.member_id,

                    position,

                    member.seniority

                );

                await finishMutation(

                    "Antigüedad actualizada correctamente."

                );

            });

        });

        editor.append(form);

        updateButtons();

        editor.scrollIntoView({

            behavior: "smooth",

            block: "nearest"

        });

    }


   // =============================================
// REINCORPORAR TRABAJADOR
// =============================================

function showReinstateEditor(member) {

    if (!openEditor("Reincorporar trabajador")) {

        return;

    }

    const form = createElement("form");

    const select = createElement("select");

    const members =

        getActiveMembers(member.personnel_group);

    const groupLabel =

        member.personnel_group === "ordinary"

            ? "Ordinarios"

            : "Extraordinarios";


    // Posiciones disponibles

    for (

        let position = 1;

        position <= members.length + 1;

        position++

    ) {

        select.append(

            createOption(

                position,

                position === members.length + 1

                    ? `${position} — Al final del grupo`

                    : String(position)

            )

        );

    }


    // Proponer la posicion anterior

    select.value = String(

        Math.min(

            member.seniority,

            members.length + 1

        )

    );


    // Vista previa del nuevo orden

    const preview = createElement(

        "div",

        "personnel-order-preview"

    );


    function updatePreview() {

        const ordered = [...members];

        ordered.splice(

            Number(select.value) - 1,

            0,

            member

        );

        preview.replaceChildren(

            createElement(

                "strong",

                "",

                "Nuevo orden de antigüedad"

            )

        );

        const list = createElement("ol");

        for (const item of ordered) {

            list.append(

                createElement(

                    "li",

                    item.member_id === member.member_id

                        ? "personnel-highlight"

                        : "",

                    item.identifier

                )

            );

        }

        preview.append(list);

    }


    select.addEventListener(

        "change",

        updatePreview

    );

    updatePreview();


    // Informacion del trabajador

    form.append(

        createElement(

            "p",

            "",

            `Trabajador: ${member.identifier}`

        ),

        createElement(

            "p",

            "",

            `Grupo: ${groupLabel}`

        ),

        createField(

            "Nueva posición de antigüedad",

            select

        ),

        createElement(

            "p",

            "personnel-help",

            "Se conservarán el identificador, el grupo original y todo el historial del trabajador."

        ),

        preview

    );


    createEditorActions(

        form,

        "Confirmar reincorporación"

    );


    // Guardar reincorporacion

    form.addEventListener("submit", event => {

        event.preventDefault();

        if (busy) {

            return;

        }

        const position = Number(select.value);

        if (!window.confirm(

            `¿Deseas reincorporar a ${member.identifier}?`

            + `\n\nGrupo: ${groupLabel}`

            + `\nNueva antigüedad: ${position}`

            + "\n\nSe conservará su historial y se reorganizará automáticamente el grupo."

        )) {

            return;

        }

        void performOperation(async () => {

            await reinstateServiceMember(

                serviceId,

                member.member_id,

                position,

                member.left_at,

                true

            );

            await finishMutation(

                "Trabajador reincorporado correctamente."

            );

        });

    });


    editor.append(form);

    updateButtons();

    editor.scrollIntoView({

        behavior: "smooth",

        block: "nearest"

    });

}


// =============================================
// DAR DE BAJA
// =============================================

    function requestRemoval(member) {

        if (busy || editing || !loaded) {

            return;

        }

        if (!window.confirm(

    `¿Deseas dar de baja a ${member.identifier} de este servicio?`

    + "\n\nSe conservará su historial y su pertenencia a otros servicios."

    + "\nSe reorganizará la antigüedad del grupo."

    + "\n\nPodrás reincorporarlo posteriormente."

)) {

    return;

}

        void performOperation(async () => {

            await removeServiceMember(

                serviceId,

                member.member_id,

                member.seniority,

                true

            );

            await finishMutation(

                "Trabajador dado de baja correctamente."

            );

        });

    }


    // =============================================
    // EVENTOS PRINCIPALES
    // =============================================

    addButton.addEventListener(

        "click",

        () => showAddEditor("single")

    );

    batchButton.addEventListener(

        "click",

        () => showAddEditor("batch")

    );

    existingButton.addEventListener(

        "click",

        () => showAddEditor("existing")

    );

    inactiveCheckbox.addEventListener("change", () => {

        showInactive = inactiveCheckbox.checked;

        renderLists();

    });

    reloadButton.addEventListener("click", () => {

        if (busy || editing) {

            return;

        }

        void performOperation(async () => {

            await refreshData();

            showMessage();

        });

    });

    backButton.addEventListener("click", () => {

        if (busy || !confirmDiscard()) {

            return;

        }

        closeEditor();

        setOperationInProgress(false);

        onBack();

    });

    continueButton.addEventListener("click", () => {

        if (busy || editing || !loaded) {

            return;

        }

        setUnsavedChanges(false);

        setOperationInProgress(false);

        onContinue();

    });


    // =============================================
    // CARGA INICIAL
    // =============================================

    updateButtons();

    void performOperation(async () => {

        await refreshData();

        showMessage();

    });

}
