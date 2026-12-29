import { supabase } from "../supabase.js";

import {
    confirmNavigation,
    setUnsavedChanges,
    setOperationInProgress,
    clearNavigationProtection
} from "../navigation-state.js";


const REASONS = {
    course: "Curso",
    maneuvers: "Maniobras",
    service_commission: "Comisión de servicio",
    medical_leave: "Baja médica",
    official_leave: "Permiso oficial",
    other_work_reason: "Otro motivo de trabajo",
    exceptional: "Circunstancia excepcional"
};

const STATUSES = {
    approved: "Aprobada",
    pending: "Pendiente",
    denied: "Denegada",
    cancelled: "Cancelada"
};


function el(tag, className = "", text) {

    const node = document.createElement(tag);

    if (className) node.className = className;

    if (text !== undefined) node.textContent = text;

    return node;

}


function button(text, className = "secondary-button") {

    const node = el("button", className, text);

    node.type = "button";

    return node;

}


function formatDate(value) {

    return value
        ? value.slice(0, 10).split("-").reverse().join("/")
        : "Sin determinar";

}


function formatRange(start, end) {

    return formatDate(start) + " – " + formatDate(end);

}


function localDateTime(value) {

    return formatDate(value) + " " + value.slice(11, 16);

}


function errorMessage(error) {

    if (error?.code === "42501") {

        return "No tienes permisos para gestionar deducciones.";

    }

    const text = error?.message ?? "";

    const known = [

        "Selecciona", "Introduce", "La fecha", "Ya existe",
        "Los datos", "La deduccion", "Alguno", "Solo se pueden",
        "Indica", "El servicio", "Es necesario", "Las observaciones",
        "No existen", "La gestion"

    ];

    return known.some(prefix => text.startsWith(prefix))

        ? text

        : "No se ha podido confirmar la operación. Actualiza el listado antes de volver a intentarlo.";

}


async function rpc(name, args) {

    const { data, error } = await supabase.rpc(name, args);

    if (error) throw error;

    if (!data || typeof data !== "object") {

        throw new Error("Respuesta incorrecta");

    }

    return data;

}


function field(title, control, id) {

    const wrap = el("div", "deduction-field");

    control.id = id;

    const label = el("label", "", title);

    label.htmlFor = id;

    const error = el("small", "deduction-field-error");

    error.id = id + "-error";

    control.setAttribute("aria-describedby", error.id);

    wrap.append(label, control, error);

    return { wrap, control, error };

}


// PANTALLA PRINCIPAL

export async function renderAdminDeductions(
    container,
    serviceId,
    serviceName,
    onBack
) {

    const section = el("section", "deduction-section");

    const toolbar = el("div", "deduction-toolbar");

    const heading = el("h2", "", "Deducciones");

    const back = button("Volver al cuadrante");

    const refresh = button("Actualizar");

    const add = button("+ Nueva deducción", "");

    add.disabled = true;

    toolbar.append(heading, back, refresh, add);

    const service = el("p", "schedule-range", serviceName);

    const list = el("div");

    const editor = el("div");

    section.append(toolbar, service, list, editor);

    container.replaceChildren(section);

    let model = null;

    let loadId = 0;

    let filter = "all";


    function closeEditor() {

        editor.replaceChildren();

        list.hidden = false;

        add.disabled = !model;

        refresh.disabled = false;

        clearNavigationProtection();

    }


    back.addEventListener("click", () => {

        if (!confirmNavigation()) return;

        clearNavigationProtection();

        onBack();

    });


    refresh.addEventListener("click", () => {

        if (!confirmNavigation()) return;

        closeEditor();

        load();

    });


    add.addEventListener(
        "click",
        () => openEditor("create", null)
    );


    async function load() {

        const request = ++loadId;

        model = null;

        add.disabled = true;

        list.replaceChildren(
            el("p", "", "Cargando deducciones...")
        );

        try {

            const data = await rpc("get_admin_deductions", {
                target_service_id: serviceId
            });

            if (!section.isConnected || request !== loadId) return;

            if (

                data.service_id !== serviceId ||

                !Array.isArray(data.members) ||

                !Array.isArray(data.deductions)

            ) {

                throw new Error("Respuesta incorrecta");

            }

            model = data;

            add.disabled = false;

            renderList();

        } catch (error) {

            if (!section.isConnected || request !== loadId) return;

            list.replaceChildren(
                el("p", "status-error", errorMessage(error))
            );

        }

    }


    // LISTADO DE DEDUCCIONES

    function renderList() {

        const filterLabel = el(
            "label",
            "deduction-filter",
            "Estado"
        );

        const select = el("select");

        select.setAttribute(
            "aria-label",
            "Filtrar deducciones por estado"
        );

        for (const [value, label] of Object.entries({

            all: "Todas",

            ...STATUSES

        })) {

            const option = el("option", "", label);

            option.value = value;

            select.append(option);

        }

        select.value = filter;

        filterLabel.append(select);

        select.addEventListener("change", () => {

            filter = select.value;

            renderList();

        });

        list.replaceChildren(filterLabel);


        const records = model.deductions.filter(

            d => filter === "all" || d.status === filter

        );

        if (!records.length) {

            list.append(

                el(
                    "p",
                    "section-placeholder",
                    "No hay deducciones en este listado."
                )

            );

            return;

        }


        const wrapper = el("div", "schedule-table-wrap");

        const table = el("table", "deduction-table");

        const head = el("thead");

        const headers = el("tr");

        for (const text of [

            "Trabajador",
            "Motivo",
            "Desde / hasta",
            "Estado",
            "Observaciones",
            "Acciones"

        ]) {

            const th = el("th", "", text);

            th.scope = "col";

            headers.append(th);

        }

        head.append(headers);

        const body = el("tbody");


        for (const d of records) {

            const row = el("tr");

            const statusCell = el("td");

            statusCell.append(

                el(

                    "span",

                    "deduction-status deduction-status-" + d.status,

                    STATUSES[d.status] ?? d.status

                )

            );

            const actions = el("td");

            if (d.status === "approved") {

                const controls = el(
                    "div",
                    "deduction-row-actions"
                );

                const edit = button("Modificar");

                const cancel = button(
                    "Cancelar",
                    "deduction-cancel-button"
                );

                edit.addEventListener(
                    "click",
                    () => openEditor("modify", d)
                );

                cancel.addEventListener(
                    "click",
                    () => openEditor("cancel", d)
                );

                controls.append(edit, cancel);

                actions.append(controls);

            } else {

                actions.textContent = "—";

            }

            row.append(

                el("td", "", d.identifier),

                el(
                    "td",
                    "",
                    REASONS[d.reason_category] ?? d.reason_category
                ),

                el(
                    "td",
                    "",
                    formatRange(d.start_date, d.end_date)
                ),

                statusCell,

                el(
                    "td",
                    "",
                    d.administrator_notes || d.justification || "—"
                ),

                actions

            );

            body.append(row);

        }

        table.append(head, body);

        wrapper.append(table);

        list.append(wrapper);

    }


    // FORMULARIO DE CREACION, EDICION Y CANCELACION

    function openEditor(mode, record) {

        if (!model || !confirmNavigation()) return;

        clearNavigationProtection();

        list.hidden = true;

        add.disabled = true;

        refresh.disabled = true;

        const creating = mode === "create";

        const cancelling = mode === "cancel";

        const form = el(
            "form",
            "service-form-section deduction-editor"
        );

        form.noValidate = true;

        form.append(

            el(

                "h3",

                "",

                creating

                    ? "Nueva deducción"

                    : cancelling

                        ? "Cancelar deducción"

                        : "Modificar deducción"

            )

        );


        const controls = [];

        const checks = [];

        const personError = el(
            "small",
            "deduction-field-error"
        );


        if (creating) {

            const group = el(
                "fieldset",
                "deduction-personnel"
            );

            group.append(el("legend", "", "Trabajadores"));

            for (const [key, title] of [

                ["ordinary", "Ordinarios"],

                ["extraordinary", "Extraordinarios"]

            ]) {

                const members = model.members.filter(

                    m => m.group === key

                );

                if (!members.length) continue;

                group.append(el("strong", "", title));

                const choices = el(
                    "div",
                    "deduction-choices"
                );

                for (const member of members) {

                    const label = el(
                        "label",
                        "deduction-choice"
                    );

                    const check = el("input");

                    check.type = "checkbox";

                    check.value = member.id;

                    label.append(

                        check,

                        el("span", "", member.identifier)

                    );

                    checks.push(check);

                    controls.push(check);

                    choices.append(label);

                }

                group.append(choices);

            }

            group.append(personError);

            form.append(group);

        } else {

            form.append(
                el("p", "schedule-range", record.identifier)
            );

        }


        // FECHAS Y MOTIVO

        const start = el("input");

        start.type = "date";

        start.value = record?.start_date ?? "";

        const end = el("input");

        end.type = "date";

        end.value = record?.end_date ?? "";

        const unknown = el("input");

        unknown.type = "checkbox";

        unknown.checked = Boolean(record && !record.end_date);

        const unknownLabel = el(
            "label",
            "deduction-choice"
        );

        unknownLabel.append(

            unknown,

            el("span", "", "Sin fecha de finalización")

        );

        const reason = el("select");

        const placeholder = el(
            "option",
            "",
            "Seleccionar motivo"
        );

        placeholder.value = "";

        reason.append(placeholder);

        for (const [value, title] of Object.entries(REASONS)) {

            const option = el("option", "", title);

            option.value = value;

            reason.append(option);

        }

        reason.value = record?.reason_category ?? "";


        const startField = field(
            "Fecha de inicio",
            start,
            "deduction-start"
        );

        const endField = field(
            "Fecha de finalización",
            end,
            "deduction-end"
        );

        const reasonField = field(
            "Motivo",
            reason,
            "deduction-reason"
        );

        const notes = el("textarea");

        notes.maxLength = 1000;

        notes.rows = 3;

        const notesField = field(

            creating

                ? "Observaciones (opcionales)"

                : "Motivo del cambio u observaciones",

            notes,

            "deduction-notes"

        );


        if (cancelling) {

            form.append(

                el(
                    "p",
                    "",
                    formatRange(record.start_date, record.end_date)
                ),

                el(
                    "p",
                    "",
                    REASONS[record.reason_category] ??
                    record.reason_category
                ),

                el(
                    "p",
                    "",
                    "La deducción dejará de mostrarse en el cuadrante, pero se conservará en el historial."
                )

            );

        } else {

            const fields = el(
                "div",
                "deduction-fields-grid"
            );

            fields.append(

                startField.wrap,

                endField.wrap,

                unknownLabel,

                reasonField.wrap

            );

            controls.push(start, end, unknown, reason);

            form.append(fields);

        }

        if (record?.justification) {

            form.append(

                el(
                    "p",
                    "",
                    "Justificación original: " + record.justification
                )

            );

        }

        controls.push(notes);

        form.append(notesField.wrap);


        // COMPROBACIONES Y BOTONES

        const review = el("div", "deduction-review");

        const message = el("p", "service-form-message");

        message.setAttribute("role", "status");

        const actions = el(
            "div",
            "service-form-actions"
        );

        const checkButton = button("Comprobar");

        checkButton.type = "submit";

        const save = button(

            cancelling

                ? "Confirmar cancelación"

                : "Guardar deducción",

            ""

        );

        const close = button("Volver al listado");

        actions.append(close, checkButton, save);

        form.append(review, message, actions);

        editor.replaceChildren(form);


        let busy = false;

        let done = false;

        let preview = null;

        let impacted = false;


        function updateButtons() {

            for (const control of controls) {

                control.disabled = busy || done;

            }

            if (!cancelling) {

                end.disabled = busy || done || unknown.checked;

                endField.wrap.hidden = unknown.checked;

            }

            checkButton.disabled = busy || done;

            save.disabled =

                busy ||

                done ||

                !preview ||

                (impacted && !notes.value.trim());

            close.disabled = busy;

        }


        function setBusy(value) {

            busy = value;

            setOperationInProgress(value);

            updateButtons();

        }


        function invalidate() {

            preview = null;

            impacted = false;

            review.replaceChildren();

            message.textContent = "";

            for (const f of [

                startField,
                endField,
                reasonField,
                notesField

            ]) {

                f.error.textContent = "";

                f.control.removeAttribute("aria-invalid");

            }

            personError.textContent = "";

            setUnsavedChanges(true);

            updateButtons();

        }


        form.addEventListener("input", invalidate);

        form.addEventListener("change", invalidate);


        function fail(f, text) {

            f.error.textContent = text;

            f.control.setAttribute("aria-invalid", "true");

            f.control.focus();

            return null;

        }


        // VALIDAR DATOS

        function getArgs() {

            const ids = checks

                .filter(c => c.checked)

                .map(c => c.value);

            if (creating && !ids.length) {

                personError.textContent =
                    "Selecciona al menos un trabajador.";

                checks[0]?.focus();

                return null;

            }

            if (!cancelling) {

                if (!start.value) {

                    return fail(
                        startField,
                        "Introduce la fecha de inicio."
                    );

                }

                if (!unknown.checked && !end.value) {

                    return fail(
                        endField,
                        "Introduce la fecha de finalización o marca la casilla."
                    );

                }

                if (!unknown.checked && end.value < start.value) {

                    return fail(
                        endField,
                        "La fecha final no puede ser anterior a la inicial."
                    );

                }

                if (!reason.value) {

                    return fail(
                        reasonField,
                        "Selecciona un motivo."
                    );

                }

            }

            if (creating) {

                return {

                    target_service_id: serviceId,

                    supplied_member_ids: ids,

                    supplied_start_date: start.value,

                    supplied_end_date:
                        unknown.checked ? null : end.value,

                    supplied_reason: reason.value,

                    supplied_justification: notes.value.trim()

                };

            }

            return {

                target_deduction_id: record.id,

                operation: mode,

                supplied_start_date:

                    cancelling
                        ? record.start_date
                        : start.value,

                supplied_end_date:

                    cancelling

                        ? record.end_date

                        : unknown.checked
                            ? null
                            : end.value,

                supplied_reason:

                    cancelling

                        ? record.reason_category

                        : reason.value,

                supplied_justification: notes.value.trim(),

                expected_updated_at: record.updated_at

            };

        }


        // MOSTRAR CONSECUENCIAS

        function displayPreview(data) {

            review.replaceChildren();

            const groups = creating

                ? [

                    [
                        "Nombramientos afectados",
                        data.affected_appointments
                    ]

                ]

                : [

                    [
                        "Nombramientos afectados anteriormente",
                        data.previous_impacts
                    ],

                    [
                        "Nombramientos afectados después del cambio",
                        data.new_impacts
                    ]

                ];


            impacted = false;

            for (const [title, appointments] of groups) {

                if (!Array.isArray(appointments)) {

                    throw new Error("Respuesta incorrecta");

                }

                if (!appointments.length) continue;

                impacted = true;

                review.append(el("h4", "", title));

                const items = el("ul");

                for (const a of appointments) {

                    items.append(

                        el(

                            "li",

                            "",

                            a.identifier + " · " +

                            (
                                a.role === "holder"
                                    ? "Titular"
                                    : "Imaginaria"
                            ) +

                            " · " + a.type_name + " · " +

                            localDateTime(a.starts_local) +

                            " – " +

                            localDateTime(a.ends_local)

                        )

                    );

                }

                review.append(items);

            }


            const coincident = data.overlapping_deductions;

            if (!Array.isArray(coincident)) {

                throw new Error("Respuesta incorrecta");

            }

            if (coincident.length) {

                review.append(

                    el(
                        "h4",
                        "",
                        "Otras deducciones coincidentes"
                    )

                );

                const items = el("ul");

                for (const d of coincident) {

                    items.append(

                        el(

                            "li",

                            "",

                            (
                                d.identifier
                                    ? d.identifier + " · "
                                    : ""
                            ) +

                            formatRange(d.start_date, d.end_date) +

                            " · " +

                            (STATUSES[d.status] ?? d.status)

                        )

                    );

                }

                review.append(items);

            }


            if (impacted) {

                review.append(

                    el(
                        "p",
                        "status-error",
                        "Hay nombramientos que deben revisarse. No se modificarán automáticamente."
                    )

                );

                if (!notes.value.trim()) {

                    review.append(

                        el(
                            "p",
                            "status-error",
                            "Indica el motivo y vuelve a comprobar antes de guardar."
                        )

                    );

                }

            } else if (!coincident.length) {

                review.append(

                    el(
                        "p",
                        "status-success",
                        "No se han detectado nombramientos ni deducciones coincidentes."
                    )

                );

            }

        }


        // COMPROBAR ANTES DE GUARDAR

        form.addEventListener("submit", async event => {

            event.preventDefault();

            if (busy || done) return;

            const args = getArgs();

            if (!args) return;

            preview = null;

            review.replaceChildren();

            message.textContent = "";

            setBusy(true);

            try {

                const data = await rpc(

                    creating

                        ? "register_admin_deductions"

                        : "update_admin_deduction",

                    {

                        ...args,

                        apply_changes: false,

                        expected_fingerprint: null

                    }

                );

                if (!form.isConnected) return;

                if (

                    data.saved !== false ||

                    typeof data.fingerprint !== "string"

                ) {

                    throw new Error("Respuesta incorrecta");

                }

                displayPreview(data);

                preview = data;

                message.className = "status-success";

                message.textContent =
                    "Comprobación realizada. Revisa el resultado.";

            } catch (error) {

                if (!form.isConnected) return;

                preview = null;

                message.className = "status-error";

                message.textContent = errorMessage(error);

            } finally {

                if (form.isConnected) setBusy(false);

            }

        });


        // GUARDAR

        save.addEventListener("click", async () => {

            if (busy || done || !preview) return;

            const args = getArgs();

            if (!args) return;

            if (

                (

                    impacted ||

                    cancelling ||

                    preview.overlapping_deductions.length

                )

                &&

                !window.confirm(

                    "¿Confirmas la operación con las consecuencias indicadas?"

                )

            ) return;

            const fingerprint = preview.fingerprint;

            setBusy(true);

            message.textContent = "";

            try {

                const data = await rpc(

                    creating

                        ? "register_admin_deductions"

                        : "update_admin_deduction",

                    {

                        ...args,

                        apply_changes: true,

                        expected_fingerprint: fingerprint

                    }

                );

                if (!form.isConnected) return;

                if (data.saved !== true) {

                    throw new Error("Respuesta incorrecta");

                }

                done = true;

                preview = null;

                review.replaceChildren();

                message.className = "status-success";

                message.textContent = creating

                    ? "Deducciones guardadas correctamente: " +
                        data.member_count

                    : cancelling

                        ? "Deducción cancelada correctamente."

                        : "Deducción modificada correctamente.";

                if (impacted) {

                    review.append(

                        el(
                            "p",
                            "status-error",
                            "Quedan nombramientos pendientes de revisión."
                        )

                    );

                }

                setUnsavedChanges(false);

            } catch (error) {

                if (!form.isConnected) return;

                preview = null;

                message.className = "status-error";

                message.textContent = errorMessage(error);

            } finally {

                if (form.isConnected) setBusy(false);

            }

        });


        close.addEventListener("click", () => {

            if (!confirmNavigation()) return;

            closeEditor();

            load();

        });

        updateButtons();

    }

    await load();

}
