import {
    calculateInitializationPeriod
} from "./initialization.js";


// ELEMENTOS AUXILIARES

function element(tag, className = "", text = "") {

    const node = document.createElement(tag);

    node.className = className;
    node.textContent = text;

    return node;

}


function formatDate(value) {

    if (!value) return "—";

    const parts = value.split("-");

    return `${parts[2]}/${parts[1]}/${parts[0]}`;

}


function getPeriod(type, startDate) {

    if (!type || !startDate) return null;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
        return null;
    }

    const date = new Date(
        `${startDate}T00:00:00Z`
    );

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== startDate
    ) {
        return null;
    }

    const weekday = date.getUTCDay() || 7;

    if (weekday !== Number(type.start_weekday)) {
        return null;
    }

    const startTime = String(
        type.start_time
    ).slice(0, 5);

    const endTime = String(
        type.end_time
    ).slice(0, 5);

    let days = (
        Number(type.end_weekday) -
        Number(type.start_weekday) + 7
    ) % 7;

    if (days === 0 && endTime <= startTime) {
        days = 7;
    }

    date.setUTCDate(
        date.getUTCDate() + days
    );

    const endDate = date.toISOString().slice(0, 10);

    return {

        startDate,
        endDate,
        startTime,
        endTime,

        startKey: `${startDate}T${startTime}`,
        endKey: `${endDate}T${endTime}`

    };

}


function periodsOverlap(first, second) {

    return (
        first.startKey < second.endKey &&
        second.startKey < first.endKey
    );

}


// FORMULARIO PRINCIPAL

export function renderInitializationAppointments(
    container,
    context,
    initialData,
    onChange,
    showMessage,
    performOperation
) {

    if (!Array.isArray(initialData.appointments)) {

        initialData.appointments = [];

    }

    const appointments = initialData.appointments;

    const types = context.service_types;
    const members = context.personnel;

    let editingIndex = null;
    let editable = context.editable;

    const panel = element(
        "section",
        "initialization-panel initialization-appointments"
    );

    const heading = element(
        "h3",
        "",
        "Nombramientos anteriores"
    );

    const description = element(
        "p",
        "initialization-help",
        "Introduce los servicios que ya estaban nombrados antes de comenzar a utilizar la aplicación. Si no existen, deja este apartado vacío."
    );

    const editor = element(
        "div",
        "initialization-appointment-editor"
    );

    const list = element(
        "div",
        "initialization-table-wrapper"
    );


    // CREAR CAMPOS

    function field(labelText, control, fullWidth = false) {

        const wrapper = element(
            "div",
            "initialization-field"
        );

        if (fullWidth) {

            wrapper.classList.add(
                "initialization-appointment-full"
            );

        }

        const label = element(
            "label",
            "",
            labelText
        );

        label.htmlFor = control.id;

        const error = element(
            "small",
            "initialization-appointment-error"
        );

        error.hidden = true;

        wrapper.append(label, control, error);

        editor.appendChild(wrapper);

        return { control, error };

    }


    function select(id, placeholder, options) {

        const input = element("select");

        input.id = id;

        input.append(
            new Option(placeholder, "")
        );

        for (const [value, label] of options) {

            input.append(
                new Option(label, value)
            );

        }

        return input;

    }


    const typeInput = select(
        "initial-appointment-type",
        "Selecciona un tipo",
        types.map(type => [
            type.id,
            type.name
        ])
    );

    const dateInput = element("input");

    dateInput.id = "initial-appointment-date";
    dateInput.type = "date";

    const memberOptions = members.map(member => [

        member.member_id,

        `${member.identifier} (${member.personnel_group === "ordinary"
            ? "Ordinario"
            : "Extraordinario"})`

    ]);

    const holderInput = select(
        "initial-appointment-holder",
        "Selecciona al titular",
        memberOptions
    );

    const backupInput = select(
        "initial-appointment-backup",
        "Selecciona al imaginaria",
        memberOptions
    );

    const notesInput = element("textarea");

    notesInput.id = "initial-appointment-notes";
    notesInput.rows = 2;

    notesInput.placeholder =
        "Observaciones, si procede";

    const typeField = field(
        "Tipo de servicio",
        typeInput
    );

    const dateField = field(
        "Fecha de inicio",
        dateInput
    );

    const preview = element(
        "p",
        "initialization-appointment-preview initialization-appointment-full"
    );

    editor.appendChild(preview);

    const holderField = field(
        "Titular",
        holderInput
    );

    const backupField = field(
        "Imaginaria",
        backupInput
    );

    const reasonInput = select(

    "initial-appointment-reason",

    "Selecciona un motivo",

    [

        ["natural", "Servicio propio"],

        ["absence_recovery", "Recuperación por ausencia pendiente"],

        ["planned_recovery", "Recuperación por ausencia futura prevista"],

        ["debt_repayment", "Devolución de deuda"],

        ["exchange_cover", "Intercambio de servicio"]

    ]

);


const naturalMemberInput = select(

    "initial-appointment-natural-member",

    "Selecciona un trabajador",

    memberOptions

);


const extraOpenInput = select(

    "initial-appointment-extra-open",

    "Seleccionar",

    [
        ["yes", "Sí"],
        ["no", "No"]
    ]

);


const reasonField = field(
    "Motivo del nombramiento",
    reasonInput
);

const naturalMemberField = field(
    "Trabajador al que correspondía el turno",
    naturalMemberInput
);

const extraOpenField = field(
    "¿Estaba abierto el cuadrante de extraordinarios?",
    extraOpenInput,
    true
);


const notesField = field(
    "Observaciones",
    notesInput,
    true
);

    const fields = [
    typeField,
    dateField,
    holderField,
    backupField,
    reasonField,
    naturalMemberField,
    extraOpenField,
    notesField
];

    const actions = element(
        "div",
        "service-form-actions initialization-appointment-full"
    );

    const addButton = element(
        "button",
        "",
        "Añadir nombramiento"
    );

    addButton.type = "button";

    const cancelButton = element(
        "button",
        "secondary-button",
        "Cancelar"
    );

    cancelButton.type = "button";

    actions.append(
        cancelButton,
        addButton
    );

    editor.appendChild(actions);


    // VALIDACION

    function clearErrors() {

        for (const item of fields) {

            item.error.hidden = true;
            item.error.textContent = "";

            item.control.removeAttribute(
                "aria-invalid"
            );

        }

    }


    function showError(item, text) {

        item.error.textContent = text;
        item.error.hidden = false;

        item.control.setAttribute(
            "aria-invalid",
            "true"
        );

    }


    function getType(id) {

        return types.find(
            type => type.id === id
        );

    }


    function getMember(id) {

        return members.find(
            member => member.member_id === id
        );

    }


    function getRowErrors(row, ignoredIndex) {

        const errors = [];

        const type = getType(
            row?.service_type_id
        );

        if (!type) {

            errors.push([
                typeField,
                "Selecciona un tipo de servicio válido."
            ]);

        }

        const period = getPeriod(
            type,
            row?.start_date
        );

        if (!period) {

            errors.push([
                dateField,
                "Selecciona una fecha compatible con el día de inicio del servicio."
            ]);

        }

        if (!getMember(row?.holder_member_id)) {

            errors.push([
                holderField,
                "Selecciona un titular válido."
            ]);

        }

        if (!getMember(row?.backup_member_id)) {

            errors.push([
                backupField,
                "Selecciona un imaginaria válido."
            ]);

        } else if (
            row.backup_member_id ===
            row.holder_member_id
        ) {

            errors.push([
                backupField,
                "El titular y el imaginaria deben ser personas distintas."
            ]);

        }

        if (
            row?.notes != null &&
            typeof row.notes !== "string"
        ) {

            errors.push([
                notesField,
                "Las observaciones no son válidas."
            ]);

        }

       const kind = row?.assignment_kind;

const naturalMember = getMember(
    row?.natural_member_id
);

const holder = getMember(
    row?.holder_member_id
);


if (![

    "natural",

    "absence_recovery",

    "planned_recovery",

    "debt_repayment",

    "exchange_cover"

].includes(kind)) {

    errors.push([

        reasonField,

        "Selecciona el motivo del nombramiento."

    ]);

} else if (kind === "natural") {

    if (
        row.natural_member_id !==
        row.holder_member_id
    ) {

        errors.push([

            reasonField,

            "El turno natural debe corresponder al titular."

        ]);

    }

} else if ([

    "absence_recovery",

    "planned_recovery"

].includes(kind)) {

    if (row.natural_member_id != null) {

        errors.push([

            reasonField,

            "La recuperación no consume otro turno natural."

        ]);

    }

} else {

    if (

        !naturalMember ||

        row.natural_member_id ===
            row.holder_member_id

    ) {

        errors.push([

            naturalMemberField,

            "Selecciona un trabajador distinto del titular."

        ]);

    }

    if (

        kind === "debt_repayment" &&

        holder &&

        naturalMember &&

        holder.personnel_group !==
            naturalMember.personnel_group &&

        row.extraordinary_open !== true

    ) {

        errors.push([

            extraOpenField,

            "El cuadrante de extraordinarios debe estar abierto."

        ]);

    }

}


if (period) {

    const overlaps = appointments.some(
                (other, index) => {

                    if (index === ignoredIndex) {
                        return false;
                    }

                    const otherPeriod = getPeriod(
                        getType(other?.service_type_id),
                        other?.start_date
                    );

                    return (
                        otherPeriod &&
                        periodsOverlap(period, otherPeriod)
                    );

                }
            );

            if (overlaps) {

                errors.push([
                    dateField,
                    "Este periodo coincide con otro servicio ya introducido."
                ]);

            }

        }

        return errors;

    }


    // VISTA PREVIA DEL PERIODO

    function updateAssignmentFields() {

    const needsOther = [

        "debt_repayment",

        "exchange_cover"

    ].includes(reasonInput.value);


    naturalMemberInput.parentElement.hidden =
        !needsOther;


    if (!needsOther) {

        naturalMemberInput.value = "";

    }


    const holder = getMember(
        holderInput.value
    );

    const naturalMember = getMember(
        naturalMemberInput.value
    );


    const needsExtraConfirmation =

        reasonInput.value === "debt_repayment" &&

        holder &&

        naturalMember &&

        holder.personnel_group !==
            naturalMember.personnel_group;


    extraOpenInput.parentElement.hidden =
        !needsExtraConfirmation;


    if (!needsExtraConfirmation) {

        extraOpenInput.value = "";

    }

}


function updatePreview() {

    updateAssignmentFields();

        const type = getType(
            typeInput.value
        );

        const period = getPeriod(
            type,
            dateInput.value
        );

        if (!period) {

    if (type && dateInput.value) {

        const weekdays = [
            "",
            "lunes",
            "martes",
            "miércoles",
            "jueves",
            "viernes",
            "sábado",
            "domingo"
        ];

        showError(
            dateField,
            "Este tipo de servicio debe comenzar un " +
            weekdays[Number(type.start_weekday)] +
            "."
        );

        preview.textContent =
            "Selecciona una fecha de inicio válida.";

    } else {

        preview.textContent =
            "Selecciona el tipo de servicio y su fecha de inicio.";

    }

    return;

}

        preview.textContent =

            `Desde: ${formatDate(period.startDate)} ` +
            `a las ${period.startTime} · ` +

            `Hasta: ${formatDate(period.endDate)} ` +
            `a las ${period.endTime}`;

    }


    function hasPendingEditor() {

        return (
            editingIndex !== null ||
            fields.some(
                item => item.control.value !== ""
            )
        );

    }


    function resetEditor() {

        editingIndex = null;

        for (const item of fields) {

            item.control.value = "";

        }

        addButton.textContent =
            "Añadir nombramiento";

        clearErrors();

        updatePreview();

    }


    for (const item of fields) {

        item.control.addEventListener(
            "input",
            () => {

                clearErrors();
                updatePreview();
                onChange();

            }
        );

    }


    cancelButton.addEventListener(
        "click",
        () => {

            resetEditor();

            onChange();

        }
    );


    // AÑADIR O MODIFICAR

    addButton.addEventListener(
        "click",
        async () => {

            if (!editable) return;

            clearErrors();

            const row = {

                service_type_id:
                    typeInput.value,

                start_date:
                    dateInput.value,

                holder_member_id:
                    holderInput.value,

                backup_member_id:
                    backupInput.value,

                assignment_kind:
    reasonInput.value,

natural_member_id:

    reasonInput.value === "natural"
        ? holderInput.value
        : [

            "debt_repayment",

            "exchange_cover"

        ].includes(reasonInput.value)

            ? naturalMemberInput.value || null

            : null,

extraordinary_open:
    extraOpenInput.value === "yes",

notes:
    notesInput.value.trim()

            };

            const errors = getRowErrors(
                row,
                editingIndex
            );

            if (errors.length > 0) {

                for (const [item, text] of errors) {

                    showError(item, text);

                }

                errors[0][0].control.focus();

                return;

            }

            await performOperation(async () => {

                // Confirmar el periodo en Supabase.

                let period;

                try {

                    period = await calculateInitializationPeriod(
                        context.service_id,
                        row.service_type_id,
                        row.start_date
                    );

                } catch (error) {

                    showError(
                        dateField,
                        "No se ha podido comprobar el periodo. Revisa la fecha y la conexión."
                    );

                    return;

                }

                if (
                    !period ||
                    !period.starts_at ||
                    !period.ends_at
                ) {

                    throw new Error(
                        "No se ha podido calcular el periodo."
                    );

                }

                if (!panel.isConnected) return;

                if (editingIndex === null) {

                    appointments.push(row);

                } else {

                    appointments[editingIndex] = row;

                }

                resetEditor();

                renderList();

                onChange();

            });

        }
    );


    // LISTADO DE NOMBRAMIENTOS

    function renderList() {

        list.replaceChildren();

        if (appointments.length === 0) {

            list.appendChild(
                element(
                    "p",
                    "initialization-help",
                    "No hay nombramientos anteriores introducidos."
                )
            );

            return;

        }

        const table = element(
            "table",
            "initialization-table"
        );

        const thead = element("thead");
        const header = element("tr");

        for (const title of [

            "Tipo",
            "Inicio",
            "Finalización",
            "Titular",
            "Imaginaria",
            "Motivo",
            "Observaciones",
            "Acciones"

        ]) {

            header.appendChild(
                element("th", "", title)
            );

        }

        thead.appendChild(header);

        const tbody = element("tbody");

        const sorted = appointments.map(
            (row, index) => ({ row, index })
        ).sort(
            (first, second) =>
                String(first.row?.start_date ?? "")
                    .localeCompare(
                        String(second.row?.start_date ?? "")
                    )
        );

        for (const { row, index } of sorted) {

            const tr = element("tr");

            const type = getType(
                row?.service_type_id
            );

            const period = getPeriod(
                type,
                row?.start_date
            );

            const rowErrors = getRowErrors(
                row,
                index
            );

            for (const value of [

                type?.name ?? "Tipo no disponible",

                period
                    ? `${formatDate(period.startDate)} ${period.startTime}`
                    : "Fecha incorrecta",

                period
                    ? `${formatDate(period.endDate)} ${period.endTime}`
                    : "—",

                getMember(row?.holder_member_id)
                    ?.identifier ?? "No disponible",

                getMember(row?.backup_member_id)
                    ?.identifier ?? "No disponible",

               (
    {

        natural: "Servicio propio",

        absence_recovery: "Recuperación pendiente",

        planned_recovery: "Recuperación prevista",

        debt_repayment: "Devolución de deuda",

        exchange_cover: "Intercambio"

    }[row?.assignment_kind] ?? "Por configurar"
)

+

(

    [

        "debt_repayment",

        "exchange_cover"

    ].includes(row?.assignment_kind)

        ? " — " + (

            getMember(
                row?.natural_member_id
            )?.identifier ?? "Sin seleccionar"

        )

        : ""

),

row?.notes ?? "—"

            ]) {

                tr.appendChild(
                    element("td", "", String(value))
                );

            }

            const controls = element("td");

            const modify = element(
                "button",
                "secondary-button",
                "Modificar"
            );

            modify.type = "button";

            modify.addEventListener(
                "click",
                () => {

                    if (!editable) return;

                    if (
                        hasPendingEditor() &&
                        !window.confirm(
                            "Hay datos pendientes de añadir. ¿Quieres descartarlos?"
                        )
                    ) {

                        return;

                    }

                    editingIndex = index;

                    typeInput.value =
                        row?.service_type_id ?? "";

                    dateInput.value =
                        row?.start_date ?? "";

                    holderInput.value =
                        row?.holder_member_id ?? "";

                    backupInput.value =
                        row?.backup_member_id ?? "";

                   reasonInput.value =
    row?.assignment_kind ?? "";

naturalMemberInput.value =

    [

        "debt_repayment",

        "exchange_cover"

    ].includes(row?.assignment_kind)

        ? row?.natural_member_id ?? ""

        : "";


extraOpenInput.value =

    row?.extraordinary_open === true

        ? "yes"

        : row?.extraordinary_open === false

            ? "no"

            : "";


notesInput.value =
    row?.notes ?? "";

                    addButton.textContent =
                        "Guardar modificación";

                    clearErrors();

                    updatePreview();

                    onChange();

                    editor.scrollIntoView({
                        block: "nearest"
                    });

                }
            );

            const remove = element(
                "button",
                "secondary-button",
                "Eliminar"
            );

            remove.type = "button";

            remove.addEventListener(
                "click",
                () => {

                    if (!editable) return;

                    if (
                        hasPendingEditor() &&
                        !window.confirm(
                            "Hay datos pendientes de añadir. ¿Quieres descartarlos?"
                        )
                    ) {

                        return;

                    }

                    if (!window.confirm(
                        "¿Quieres eliminar este nombramiento del borrador?"
                    )) {

                        return;

                    }

                    resetEditor();

                    appointments.splice(index, 1);

                    renderList();

                    onChange();

                }
            );

            controls.append(
                modify,
                remove
            );

            tr.appendChild(controls);

            tbody.appendChild(tr);

            if (rowErrors.length > 0) {

                const errorRow = element("tr");

                const errorCell = element(
                    "td",
                    "initialization-appointment-error",
                    rowErrors.map(
                        item => item[1]
                    ).join(" ")
                );

                errorCell.colSpan = 8;

                errorRow.appendChild(errorCell);

                tbody.appendChild(errorRow);

            }

        }

        table.append(thead, tbody);

        list.appendChild(table);

        setEditable(editable);

    }


    function setEditable(value) {

        editable = Boolean(value);

        for (const control of panel.querySelectorAll(
            "input, select, textarea, button"
        )) {

            control.disabled = !editable;

        }

    }


    panel.append(
        heading,
        description,
        editor,
        list
    );

    container.replaceChildren(panel);

    updatePreview();

    renderList();

    setEditable(editable);


    return {

        setEditable,

        checkPendingEditor() {

            if (!hasPendingEditor()) {

                return true;

            }

            showMessage(
                "Añade o cancela el nombramiento que estás editando antes de continuar.",
                true
            );

            return false;

        },

        getErrors() {

            renderList();

            return appointments.flatMap(
                (row, index) =>
                    getRowErrors(row, index).map(
                        item => item[1]
                    )
            );

        }

    };

}
