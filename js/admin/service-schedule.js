import { supabase } from "../supabase.js";

import { getServices } from "./services.js";

import {
    renderAdminDeductions
} from "./admin-deductions.js";

import {
    renderAdminProposals
} from "./admin-proposals.js";

const VISIBLE_DAYS = 21;


// Crear elementos

function element(tag, className, text) {

    const node = document.createElement(tag);

    if (className) node.className = className;

    if (text !== undefined) {

        node.textContent = text;

    }

    return node;

}


// Gestion de fechas

function addDays(date, amount) {

    const value = new Date(
        date + "T00:00:00Z"
    );

    value.setUTCDate(
        value.getUTCDate() + amount
    );

    return value.toISOString().slice(0, 10);

}


function formatDate(date) {

    return date.split("-").reverse().join("/");

}


function currentMonday(timezone) {

    const parts = new Intl.DateTimeFormat(
        "en-GB",
        {
            timeZone: timezone,
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        }
    ).formatToParts(new Date());

    const values = Object.fromEntries(

        parts.map(part => [
            part.type,
            part.value
        ])

    );

    const today =
        values.year + "-" +
        values.month + "-" +
        values.day;

    const day = new Date(
        today + "T00:00:00Z"
    ).getUTCDay();

    return addDays(
        today,
        -((day + 6) % 7)
    );

}


function getDayName(date) {

    return new Intl.DateTimeFormat(
        "es-ES",
        {
            weekday: "short",
            timeZone: "UTC"
        }
    ).format(
        new Date(date + "T00:00:00Z")
    );

}


// Horario de un nombramiento dentro de un dia

function getDailyHours(period, date) {

    const start = date + "T00:00:00";

    const end =
        addDays(date, 1) + "T00:00:00";

    if (
        period.starts_local >= end ||
        period.ends_local <= start
    ) {

        return null;

    }

    const begins =
        period.starts_local > start;

    const ends =
        period.ends_local < end;

    if (begins && ends) {

        return (
            period.starts_local.slice(11, 16) +
            " – " +
            period.ends_local.slice(11, 16)
        );

    }

    if (begins) {

        return "Desde " +
            period.starts_local.slice(11, 16);

    }

    if (ends) {

        return "Hasta " +
            period.ends_local.slice(11, 16);

    }

    return "Todo el día";

}


// Consultar cuadrante

async function getSchedule(
    serviceId,
    firstDate
) {

    const lastDate = addDays(
        firstDate,
        VISIBLE_DAYS - 1
    );

    const args = {

        target_service_id: serviceId,

        first_date: firstDate,

        last_date: lastDate

    };

    const [

        { data, error },

        { data: deductions, error: deductionError }

    ] = await Promise.all([

        supabase.rpc(
            "get_admin_service_schedule",
            args
        ),

        supabase.rpc(
            "get_admin_schedule_deductions",
            args
        )

    ]);

    if (error) throw error;

    if (deductionError) throw deductionError;

    if (

        !data ||

        data.service_id !== serviceId ||

        !Array.isArray(data.members) ||

        !Array.isArray(data.periods) ||

        !Array.isArray(deductions)

    ) {

        throw new Error(
            "Respuesta del cuadrante incorrecta."
        );

    }

    return {

        ...data,

        deductions

    };

}


// Mostrar leyenda

function createLegend() {

    const legend = element(
        "div",
        "schedule-legend"
    );

    legend.append(

        element(
            "span",
            "schedule-chip schedule-holder",
            "Titular"
        ),

        element(
            "span",
            "schedule-chip schedule-backup",
            "Imaginaria"
        ),

        element(
    "span",
    "schedule-chip schedule-confirmed",
    "Confirmado"
),

element(
    "span",
    "schedule-chip schedule-deduction-approved",
    "Deducción aprobada"
),

element(
    "span",
    "schedule-chip schedule-deduction-pending",
    "Deducción pendiente"
),

element(
    "span",
    "schedule-chip schedule-deduction-denied",
    "Deducción denegada"
)

    );

    return legend;

}


// Mostrar nombramiento

function createAppointment(
    appointment,
    period,
    hours
) {

    let className = "schedule-chip ";

    if (appointment.confirmed) {

        className += "schedule-confirmed";

    } else {

        className += appointment.role === "holder"

            ? "schedule-holder"

            : "schedule-backup";

    }

    const chip = element("div", className);

    const role = appointment.role === "holder"

        ? "Titular"

        : "Imaginaria";

    chip.append(

        element(
            "strong",
            "",
            role + (appointment.confirmed ? " ✓" : "")
        ),

        element(
            "small",
            "",
            period.type_name
        ),

        element(
            "small",
            "",
            hours
        )

    );

    chip.title =
        role + " · " +
        period.type_name + " · " +
        formatDate(period.starts_local.slice(0, 10)) +
        " " + period.starts_local.slice(11, 16) +
        " – " +
        formatDate(period.ends_local.slice(0, 10)) +
        " " + period.ends_local.slice(11, 16);

    return chip;

}


// Construir tabla del cuadrante

function renderScheduleTable(
    container,
    data
) {

    const dates = Array.from(

        { length: VISIBLE_DAYS },

        (_, index) =>
            addDays(data.first_date, index)

    );

    const wrapper = element(
        "div",
        "schedule-table-wrap"
    );

    const table = element(
        "table",
        "schedule-table"
    );

    table.setAttribute(
        "aria-label",
        "Cuadrante de " + data.service_name
    );

    const head = element("thead");

    const headerRow = element("tr");

    const memberHeading = element(
        "th",
        "schedule-member",
        "Trabajador"
    );

    memberHeading.scope = "col";

    headerRow.appendChild(memberHeading);

    dates.forEach(date => {

        const heading = element("th");

        heading.scope = "col";

        heading.append(

            element("span", "", getDayName(date)),

            element(
                "small",
                "",
                formatDate(date).slice(0, 5)
            )

        );

        headerRow.appendChild(heading);

    });

    head.appendChild(headerRow);

    table.appendChild(head);

    const body = element("tbody");

    const groups = [

        ["ordinary", "Ordinarios"],

        ["extraordinary", "Extraordinarios"]

    ];

    groups.forEach(([group, title]) => {

        const members = data.members.filter(
            member => member.group === group
        );

        if (!members.length) return;

        const groupRow = element(
            "tr",
            "schedule-group-row"
        );

        const groupName = element(
            "th",
            "schedule-member",
            title
        );

        const groupSpace = element("td");

        groupSpace.colSpan = dates.length;

        groupRow.append(
            groupName,
            groupSpace
        );

        body.appendChild(groupRow);

        members.forEach(member => {

            const row = element("tr");

            const name = element(
                "th",
                "schedule-member"
            );

            name.scope = "row";

            name.append(

                element(
                    "strong",
                    "",
                    member.identifier
                ),

                element(
                    "small",
                    "",
                    member.active
                        ? "Antigüedad: " + member.seniority
                        : "Baja"
                )

            );

            row.appendChild(name);

            dates.forEach(date => {

                const cell = element(
                    "td",
                    "schedule-day"
                );

                data.periods.forEach(period => {

                    const hours = getDailyHours(
                        period,
                        date
                    );

                    if (hours === null) return;

                    period.appointments

                        .filter(
                            item =>
                                item.member_id === member.id
                        )

                        .forEach(appointment => {

                            cell.appendChild(

                                createAppointment(
                                    appointment,
                                    period,
                                    hours
                                )

                            );

                        });

                });

                const deductionStatuses = new Set(

    data.deductions

        .filter(deduction =>

            deduction.member_id === member.id &&

            deduction.start_date <= date &&

            (

                deduction.end_date === null ||

                deduction.end_date >= date

            )

        )

        .map(deduction => deduction.status)

);

const deductionLabels = {

    approved: "Deducción",

    pending: "Pendiente",

    denied: "Denegada"

};

for (const status of deductionStatuses) {

    cell.appendChild(

        element(

            "div",

            "schedule-chip schedule-deduction-" + status,

            deductionLabels[status] ?? status

        )

    );

}

if (!cell.children.length) {

    cell.classList.add(
        "schedule-empty"
    );

}

                row.appendChild(cell);

            });

            body.appendChild(row);

        });

    });

    table.appendChild(body);

    wrapper.appendChild(table);

    container.replaceChildren(wrapper);

    if (!data.periods.length) {

        const message = element(
            "p",
            "section-placeholder",
            "No hay nombramientos publicados en estas fechas."
        );

        container.appendChild(message);

    }

}


// Apartado principal del cuadrante

export async function renderServiceSchedule(container) {

    container.replaceChildren(

        element(
            "p",
            "",
            "Cargando cuadrante..."
        )

    );

    const services = (await getServices())
        .filter(service => service.status === "active");

    if (!container.isConnected) return;

    const heading = element(
        "h2",
        "",
        "Cuadrante de servicios"
    );

    if (!services.length) {

        container.replaceChildren(

            heading,

            element(
                "p",
                "section-placeholder",
                "No hay servicios activos."
            )

        );

        return;

    }

    const toolbar = element(
        "div",
        "schedule-toolbar"
    );

    const serviceField = element(
        "div",
        "schedule-field"
    );

    const serviceLabel = element(
        "label",
        "",
        "Servicio"
    );

    serviceLabel.htmlFor = "schedule-service";

    const serviceSelect = element("select");

    serviceSelect.id = "schedule-service";

    services.forEach(service => {

        const option = element(
            "option",
            "",
            service.name
        );

        option.value = service.id;

        serviceSelect.appendChild(option);

    });

    serviceField.append(
        serviceLabel,
        serviceSelect
    );

    const dateField = element(
        "div",
        "schedule-field"
    );

    const dateLabel = element(
        "label",
        "",
        "Desde"
    );

    dateLabel.htmlFor = "schedule-date";

    const dateInput = element("input");

    dateInput.type = "date";

    dateInput.id = "schedule-date";

    dateField.append(
        dateLabel,
        dateInput
    );

    const actions = element(
        "div",
        "schedule-actions"
    );

    const today = element(
        "button",
        "secondary-button",
        "Hoy"
    );

    const refresh = element(
        "button",
        "secondary-button",
        "Actualizar"
    );

  const manageDeductions = element(
    "button",
    "",
    "Gestionar deducciones"
);

const manageProposals = element(
    "button",
    "",
    "Propuestas"
);

[today, refresh, manageDeductions, manageProposals]
    .forEach(button => {

        button.type = "button";

    });

actions.append(
    today,
    refresh,
    manageDeductions,
    manageProposals
);

    toolbar.append(
        serviceField,
        dateField,
        actions
    );

    const range = element(
        "p",
        "schedule-range"
    );

    const calendar = element("div");

    let startDate = currentMonday(
        services[0].timezone
    );

    let requestId = 0;


    async function loadSchedule() {

        const currentRequest = ++requestId;

        dateInput.value = startDate;

        range.textContent =
            formatDate(startDate) + " – " +
            formatDate(
                addDays(
                    startDate,
                    VISIBLE_DAYS - 1
                )
            );

        calendar.replaceChildren(

            element(
                "p",
                "",
                "Cargando nombramientos..."
            )

        );

        try {

            const data = await getSchedule(
                serviceSelect.value,
                startDate
            );

            if (
                !container.isConnected ||
                currentRequest !== requestId
            ) return;

            renderScheduleTable(
                calendar,
                data
            );

        } catch (error) {

            if (
                !container.isConnected ||
                currentRequest !== requestId
            ) return;

            calendar.replaceChildren(

                element(
                    "p",
                    "status-error",
                    "No se ha podido cargar el cuadrante."
                )

            );

        }

    }


    serviceSelect.addEventListener(
        "change",
        loadSchedule
    );


    dateInput.addEventListener(
        "change",
        () => {

            if (!dateInput.value) {

                dateInput.value = startDate;

                return;

            }

            startDate = dateInput.value;

            loadSchedule();

        }
    );
    
    today.addEventListener(
        "click",
        () => {

            const service = services.find(
                item =>
                    item.id === serviceSelect.value
            );

            startDate = currentMonday(
                service.timezone
            );

            loadSchedule();

        }
    );


    refresh.addEventListener(
        "click",
        loadSchedule
    );


    async function showCalendar() {

    container.replaceChildren(

        heading,

        toolbar,

        range,

        createLegend(),

        calendar

    );

    await loadSchedule();

}

manageDeductions.addEventListener(
    "click",
    async () => {

        const selected = services.find(

            service =>
                service.id === serviceSelect.value

        );

        if (!selected) return;

        requestId++;

        await renderAdminDeductions(

            container,

            selected.id,

            selected.name,

            showCalendar

        );

    }
);

manageProposals.addEventListener(
    "click",
    () => {

        const selected = services.find(

            service =>
                service.id === serviceSelect.value

        );

        if (!selected) return;

        requestId++;

        renderAdminProposals(

            container,
            selected.id,
            selected.name,
            showCalendar,
            selected.timezone

        );

    }
);

await showCalendar();

}
