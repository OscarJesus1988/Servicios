function element(tag, className = "", text) {
    const node = document.createElement(tag);

    if (className) {
        node.className = className;
    }

    if (text !== undefined) {
        node.textContent = text;
    }

    return node;
}

function button(text, className = "") {
    const node = element("button", className, text);
    node.type = "button";
    return node;
}

function option(value, text) {
    const node = element("option", "", text);
    node.value = value;
    return node;
}

function field(label, control) {
    const node = element("label", "initialization-field");

    node.append(
        element("span", "", label),
        control
    );

    return node;
}

function formatDate(value) {
    if (!value) {
        return "Sin fecha";
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return "Fecha incorrecta";
    }

    const [year, month, day] = value.split("-");

    return `${day}/${month}/${year}`;
}

function validDate(value) {
    if (!value) {
        return true;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    if (value.startsWith("0000-")) {
        return false;
    }

    const date = new Date(`${value}T00:00:00Z`);

    return Number.isFinite(date.getTime()) &&
        date.toISOString().slice(0, 10) === value;
}

export function getInitialDebtErrors(debt, context) {
    const errors = {};

    if (!context.personnel.some(
        member => member.member_id === debt.debtor_member_id
    )) {
        errors.debtor_member_id =
            "Selecciona un deudor válido.";
    }

    if (!context.personnel.some(
        member => member.member_id === debt.creditor_member_id
    )) {
        errors.creditor_member_id =
            "Selecciona un acreedor válido.";
    }

    if (
        debt.debtor_member_id &&
        debt.debtor_member_id === debt.creditor_member_id
    ) {
        errors.creditor_member_id =
            "El deudor y el acreedor deben ser diferentes.";
    }

    if (!context.service_types.some(
        type => type.id === debt.service_type_id
    )) {
        errors.service_type_id =
            "Selecciona un tipo de servicio válido.";
    }

    if (!validDate(debt.origin_date)) {
        errors.origin_date =
            "Introduce una fecha válida.";
    }

    if (
        debt.notes != null &&
        typeof debt.notes !== "string"
    ) {
        errors.notes =
            "Introduce unas observaciones válidas.";
    }

    return errors;
}

export function renderInitializationDebts(
    container,
    context,
    initialData,
    onChange,
    showMessage
) {
    let editingIndex = null;
    let editable = false;
    let sortAscending = true;
    let attempted = false;

    const panel = element(
        "div",
        "initialization-panel initialization-debts"
    );

    const heading = element(
        "h3",
        "",
        "Deudas pendientes por intercambios"
    );

    const help = element(
        "p",
        "initialization-help",
        "Introduce los servicios que unos trabajadores deben a otros antes de la fecha de inicio."
    );

    const editor = element(
        "div",
        "initialization-debt-editor"
    );

    const editorHeading = element(
        "h4",
        "",
        "Añadir deuda"
    );

    const debtorSelect = element("select");
    const creditorSelect = element("select");
    const typeSelect = element("select");

    const dateInput = element("input");
    dateInput.type = "date";

    const notesInput = element("textarea");
    notesInput.rows = 2;

        const controls = {
        debtor_member_id: debtorSelect,
        creditor_member_id: creditorSelect,
        service_type_id: typeSelect,
        origin_date: dateInput,
        notes: notesInput
    };

    debtorSelect.append(
        option("", "Seleccionar trabajador")
    );

    creditorSelect.append(
        option("", "Seleccionar trabajador")
    );

    typeSelect.append(
        option("", "Seleccionar tipo de servicio")
    );

    for (const [group, label] of [
        ["ordinary", "Ordinarios"],
        ["extraordinary", "Extraordinarios"]
    ]) {
        const members = context.personnel
            .filter(member => member.personnel_group === group)
            .sort((a, b) => a.seniority - b.seniority);

        if (members.length === 0) {
            continue;
        }

        const debtorGroup = element("optgroup");
        debtorGroup.label = label;

        const creditorGroup = element("optgroup");
        creditorGroup.label = label;

        for (const member of members) {
            debtorGroup.append(
                option(member.member_id, member.identifier)
            );

            creditorGroup.append(
                option(member.member_id, member.identifier)
            );
        }

        debtorSelect.append(debtorGroup);
        creditorSelect.append(creditorGroup);
    }

    for (const type of context.service_types) {
        typeSelect.append(
            option(type.id, type.name)
        );
    }

       const notesField = field(
        "Observaciones (opcionales)",
        notesInput
    );

    notesField.classList.add(
        "initialization-debt-notes"
    );

    const addButton = button("Añadir deuda");

    const cancelButton = button(
        "Cancelar edición",
        "secondary-button"
    );

    cancelButton.hidden = true;

    const editorActions = element(
        "div",
        "initialization-toolbar"
    );

    editorActions.append(
        addButton,
        cancelButton
    );

       editor.append(
        editorHeading,
        field("Deudor", debtorSelect),
        field("Acreedor", creditorSelect),
        field("Tipo de servicio", typeSelect),
        field("Fecha de origen (opcional)", dateInput),
        notesField,
        editorActions
    );

    const summary = element(
        "p",
        "initialization-help"
    );

    const sortButton = button(
        "Fecha: más antiguas primero",
        "secondary-button"
    );

    const list = element(
        "div",
        "initialization-table-wrapper"
    );

    panel.append(
        heading,
        help,
        editor,
        element("h4", "", "Deudas introducidas"),
        summary,
        sortButton,
        list
    );

    container.replaceChildren(panel);

    function getDebt() {
        return {
            debtor_member_id: debtorSelect.value || null,
            creditor_member_id: creditorSelect.value || null,
            service_type_id: typeSelect.value || null,
            origin_date: dateInput.value || null,
            notes: notesInput.value.trim() || null
        };
    }

            function isDuplicateDebt(debt, excludedIndex = null) {
        if (!debt.origin_date) {
            return false;
        }

        return initialData.debts.some(
            (existing, index) =>
                index !== excludedIndex &&
                existing.debtor_member_id ===
                    debt.debtor_member_id &&
                existing.creditor_member_id ===
                    debt.creditor_member_id &&
                existing.service_type_id ===
                    debt.service_type_id &&
                existing.origin_date ===
                    debt.origin_date
        );
    }

    function getStoredDebtErrors(debt, index) {
        const errors = getInitialDebtErrors(
            debt,
            context
        );

        if (
            !errors.origin_date &&
            isDuplicateDebt(debt, index)
        ) {
            errors.origin_date =
                "Existe otra deuda con los mismos trabajadores, tipo y fecha.";
        }

        return errors;
    }

    function getEditorErrors() {
        const debt = getDebt();

        const errors = getInitialDebtErrors(
            debt,
            context
        );

        if (dateInput.validity.badInput) {
            errors.origin_date =
                "Introduce una fecha válida.";
        }

        if (
            !errors.origin_date &&
            isDuplicateDebt(debt, editingIndex)
        ) {
            errors.origin_date =
                "Ya existe una deuda entre estos trabajadores, del mismo tipo y con esta fecha.";
        }

        return errors;
    }
    function displayEditorErrors(errors = {}) {
        for (const [key, control] of Object.entries(controls)) {
            const previous = control.parentElement.querySelector(
                ".initialization-debt-field-error"
            );

            previous?.remove();

            const error = errors[key];

            control.classList.toggle(
                "initialization-invalid",
                Boolean(error)
            );

            control.setAttribute(
                "aria-invalid",
                String(Boolean(error))
            );

            control.removeAttribute("aria-describedby");

            if (error) {
                const message = element(
                    "span",
                    "initialization-field-error initialization-debt-field-error",
                    error
                );

                message.id = `initial-debt-error-${key}`;

                control.setAttribute(
                    "aria-describedby",
                    message.id
                );

                control.after(message);
            }
        }
    }

       function resetEditor() {
        editingIndex = null;
        attempted = false;

        debtorSelect.value = "";
        creditorSelect.value = "";
        typeSelect.value = "";
        dateInput.value = "";
        notesInput.value = "";

        cancelButton.hidden = true;

        editorHeading.textContent = "Añadir deuda";
        addButton.textContent = "Añadir deuda";

        displayEditorErrors();
    }

    function memberName(id) {
        return context.personnel.find(
            member => member.member_id === id
        )?.identifier || "Trabajador no disponible";
    }

    function typeName(id) {
        return context.service_types.find(
            type => type.id === id
        )?.name || "Tipo no disponible";
    }

    function updateControls() {
        for (const control of panel.querySelectorAll(
            "input, select, textarea, button"
        )) {
            control.disabled = !editable;
        }

        sortButton.disabled = false;
    }

    function renderList() {
        list.replaceChildren();

        const debts = initialData.debts;

        summary.textContent =
            `${debts.length} ${
                debts.length === 1 ?
                    "servicio adeudado" :
                    "servicios adeudados"
            }.`;

        if (debts.length === 0) {
            list.append(
                element(
                    "p",
                    "initialization-help",
                    "No hay deudas pendientes."
                )
            );

            return;
        }

        const table = element(
            "table",
            "initialization-table initialization-debt-table"
        );

        const head = element("thead");
        const header = element("tr");

        for (const title of [
            "Deudor",
            "Acreedor",
            "Tipo",
            "Fecha de origen",
            "Observaciones",
            "Acciones"
        ]) {
            header.append(
                element("th", "", title)
            );
        }

        head.append(header);

        const body = element("tbody");

        const ordered = debts
            .map((debt, index) => ({ debt, index }))
            .sort((a, b) => {
                const dateA = a.debt.origin_date || "";
                const dateB = b.debt.origin_date || "";

                const comparison = dateA.localeCompare(dateB);

                return (
                    sortAscending ?
                        comparison :
                        -comparison
                ) || a.index - b.index;
            });

                for (const { debt, index } of ordered) {
            const row = element("tr");

            const errors = getStoredDebtErrors(
                debt,
                index
            );

            const values = [
                [
                    "debtor_member_id",
                    memberName(debt.debtor_member_id)
                ],
                [
                    "creditor_member_id",
                    memberName(debt.creditor_member_id)
                ],
                [
                    "service_type_id",
                    typeName(debt.service_type_id)
                ],
                [
                    "origin_date",
                    formatDate(debt.origin_date)
                ],
                [
                    "notes",
                    debt.notes || "—"
                ]
            ];

            for (const [key, value] of values) {
                const cell = element("td", "", value);

                if (errors[key]) {
                    cell.classList.add(
                        "initialization-debt-invalid-cell"
                    );

                    cell.append(
                        element(
                            "span",
                            "initialization-debt-list-error",
                            errors[key]
                        )
                    );
                }

                row.append(cell);
            }

            const actions = element("td");

            const actionGroup = element(
                "div",
                "initialization-debt-actions"
            );

            const editButton = button(
                "Modificar",
                "secondary-button"
            );

            const deleteButton = button(
                "Eliminar",
                "initialization-debt-delete"
            );

            editButton.addEventListener("click", () => {
                if (!editable) {
                    return;
                }

                if (
                    hasPendingEditor() &&
                    !window.confirm(
                        "Hay una deuda sin incorporar. ¿Quieres descartar esos cambios?"
                    )
                ) {
                    return;
                }

                resetEditor();

                editingIndex = index;

                debtorSelect.value =
                    debt.debtor_member_id || "";

                creditorSelect.value =
                    debt.creditor_member_id || "";

                typeSelect.value =
                    debt.service_type_id || "";

                dateInput.value =
                    debt.origin_date || "";

                notesInput.value =
                    debt.notes || "";

                cancelButton.hidden = false;

                editorHeading.textContent =
                    "Modificar deuda";

                addButton.textContent =
                    "Guardar modificación";

                attempted = true;

                displayEditorErrors(
                    getEditorErrors()
                );

                editor.scrollIntoView({
                    behavior: "smooth",
                    block: "nearest"
                });

                debtorSelect.focus();

                onChange();
            });

            deleteButton.addEventListener("click", () => {
                if (!editable) {
                    return;
                }

                if (!window.confirm(
                    `¿Quieres eliminar la deuda de ${
                        memberName(debt.debtor_member_id)
                    } con ${
                        memberName(debt.creditor_member_id)
                    }?`
                )) {
                    return;
                }

                if (editingIndex === index) {
                    resetEditor();
                } else if (
                    editingIndex !== null &&
                    editingIndex > index
                ) {
                    editingIndex--;
                }

                initialData.debts.splice(index, 1);

                renderList();
                onChange();
            });

            actionGroup.append(
                editButton,
                deleteButton
            );

            actions.append(actionGroup);

            row.append(actions);
            body.append(row);
        }

        table.append(head, body);
        list.append(table);

        updateControls();
    }

       function hasPendingEditor() {
        return (
            editingIndex !== null ||
            debtorSelect.value !== "" ||
            creditorSelect.value !== "" ||
            typeSelect.value !== "" ||
            dateInput.value !== "" ||
            notesInput.value !== "" ||
            dateInput.validity.badInput
        );
    }

    addButton.addEventListener("click", () => {
        if (!editable) {
            return;
        }

        attempted = true;

        const errors = getEditorErrors();

        displayEditorErrors(errors);

        if (Object.keys(errors).length > 0) {
            showMessage(
                "Revisa los campos marcados en rojo en el apartado de deudas.",
                true
            );

            return;
        }

                const debt = getDebt();

        const updatedDebts = [...initialData.debts];

        if (editingIndex !== null) {
            updatedDebts[editingIndex] = debt;
        } else {
            updatedDebts.push(debt);
        }

        const encoder = new TextEncoder();

        const updatedSize = encoder.encode(
            JSON.stringify({
                ...initialData,
                debts: updatedDebts
            })
        ).length;

        if (updatedSize > 1000000) {
            showMessage(
                "Se ha superado la capacidad técnica del borrador de inicialización.",
                true
            );

            return;
        }

        initialData.debts = updatedDebts;

        resetEditor();
        renderList();
        onChange();
    });

    cancelButton.addEventListener("click", () => {
        resetEditor();
        onChange();
    });

    sortButton.addEventListener("click", () => {
        sortAscending = !sortAscending;

        sortButton.textContent = sortAscending ?
            "Fecha: más antiguas primero" :
            "Fecha: más recientes primero";

        renderList();
    });

    for (const control of Object.values(controls)) {
        control.addEventListener("input", () => {
            if (attempted) {
                displayEditorErrors(
                    getEditorErrors()
                );
            }

            onChange();
        });
    }

    renderList();
    updateControls();

    return {
        setEditable(value) {
            editable = Boolean(value);
            updateControls();
        },

        hasPendingEditor,

        checkPendingEditor() {
            if (!hasPendingEditor()) {
                return true;
            }

            attempted = true;

            displayEditorErrors(
                getEditorErrors()
            );

            showMessage(
                "Tienes una deuda pendiente de añadir o modificar. Termina esa operación antes de continuar.",
                true
            );

            return false;
        },

               getErrors() {
            return initialData.debts.flatMap(
                (debt, index) =>
                    Object.entries(
                        getStoredDebtErrors(debt, index)
                    ).map(([key, message]) => ({
                        key: `debt:${index}:${key}`,
                        message
                    }))
            );
        }
    };
}
