const TURN_OPTIONS = [
    ["pending", "Aún no ha pasado"],
    ["passed", "Ya ha pasado"]
];

const SERVICE_OPTIONS = [
    ["own", "Servicio propio"],
    ["absence_recovery", "Recuperación por ausencia"],
    ["debt_repayment", "Devolución de deuda"],
    ["none", "Nunca hizo este tipo de servicio"],
    ["unknown", "No consta"]
];

const ROUND_OPTIONS = [
    ["current", "Vuelta actual"],
    ["previous", "Vuelta anterior"],
    ["earlier", "Vuelta más antigua"],
    ["unknown", "No consta"]
];


export function prepareIndividualCounter(previous) {

    return {

        natural_turn_status:
            previous?.natural_turn_status ?? null,

        last_service_kind:
            previous?.last_service_kind ?? null,

        last_service_date:
            previous?.last_service_date ?? null,

        last_service_round:
            previous?.last_service_round ?? null,

        last_service_for_member_id:
            previous?.last_service_for_member_id ?? null,

        individual_notes:
            previous?.individual_notes ?? ""

    };

}


export function getIndividualErrors(
    counter, context, cutoffDate
) {

    const errors = [];

    const kind = counter.last_service_kind;
    const date = counter.last_service_date;
    const round = counter.last_service_round;
    const person = counter.last_service_for_member_id;

    if (!TURN_OPTIONS.some(
        ([v]) => v === counter.natural_turn_status
    )) {

        errors.push([
            "natural_turn_status",
            "Indica si ya ha pasado su turno natural."
        ]);

    }

    if (!SERVICE_OPTIONS.some(([v]) => v === kind)) {

        errors.push([
            "last_service_kind",
            "Indica qué situación corresponde al último servicio."
        ]);

    } else if (kind === "none") {

        if (
            date != null ||
            round != null ||
            person != null
        ) {

            errors.push([
                "last_service_kind",
                "El trabajador no tiene servicios anteriores. Corrige los datos asociados."
            ]);

        }

    } else {

        if (!ROUND_OPTIONS.some(
            ([v]) => v === round
        )) {

            errors.push([
                "last_service_round",
                "Indica a qué vuelta pertenecía el último servicio."
            ]);

        }

        if (date != null) {

            const parsed = new Date(
                date + "T00:00:00Z"
            );

            if (

                typeof date !== "string" ||

                !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date) ||

                date.startsWith("0000") ||

                Number.isNaN(parsed.getTime()) ||

                parsed.toISOString().slice(0, 10) !== date

            ) {

                errors.push([
                    "last_service_date",
                    "Introduce una fecha válida."
                ]);

            } else if (
                cutoffDate && date > cutoffDate
            ) {

                errors.push([
                    "last_service_date",
                    "La fecha no puede ser posterior al inicio de la aplicación."
                ]);

            }

        }

        if (
            kind === "own" &&
            round === "current" &&
            counter.natural_turn_status === "pending"
        ) {

            errors.push([
                "natural_turn_status",
                "Si ya hizo su servicio propio de esta vuelta, su turno natural ha pasado."
            ]);

        }

        if (person != null) {

            if (kind !== "debt_repayment") {

                errors.push([
                    "last_service_kind",
                    "Solo una devolución de deuda puede tener un destinatario."
                ]);

            } else if (

                person === counter.member_id ||

                !context.personnel.some(
                    m => m.member_id === person
                )

            ) {

                errors.push([
                    "last_service_for_member_id",
                    "Selecciona un trabajador válido y distinto del titular."
                ]);

            }

        }

    }

    if (
        typeof counter.individual_notes !== "string" ||
        counter.individual_notes.length > 1000
    ) {

        errors.push([
            "individual_notes",
            "Las observaciones deben tener un máximo de 1000 caracteres."
        ]);

    }

    return errors;

}


function el(tag, className = "", text = "") {

    const n = document.createElement(tag);

    n.className = className;
    n.textContent = text;

    return n;

}


function select(options, placeholder) {

    const n = el("select");

    n.append(new Option(placeholder, ""));

    for (const [value, label] of options) {

        n.append(new Option(label, value));

    }

    return n;

}


export function renderIndividualSituations(

    members,
    typeId,
    context,
    initialData,
    onChange,
    registerField

) {

    const panel = el(
        "div",
        "initialization-individual"
    );

    panel.append(

        el("h4", "", "Situación inicial individual"),

        el(
            "p",
            "initialization-help",
            "Indica la situación al inicio de la aplicación, sin contar los servicios futuros ya nombrados. Puedes dejar la fecha vacía si no la conoces."
        )

    );

    for (const member of members) {

        const counter = initialData.counters.find(
            item =>
                item.member_id === member.member_id &&
                item.service_type_id === typeId
        );

        const card = el(
            "details",
            "initialization-individual-card"
        );

        const summary = el("summary");

        const grid = el(
            "div",
            "initialization-individual-grid"
        );

        function field(key, label, control) {

            const wrapper = el(
                "div",
                "initialization-field"
            );

            control.id =
                `initial-${typeId}-${member.member_id}-${key}`;

            control.value = counter[key] ?? "";

            const title = el("label", "", label);

            title.htmlFor = control.id;

            registerField(
                `${typeId}:${member.member_id}:${key}`,
                control
            );

            wrapper.append(title, control);

            grid.appendChild(wrapper);

            return wrapper;

        }

        const turn = select(
            TURN_OPTIONS,
            "Seleccionar"
        );

        const kind = select(
            SERVICE_OPTIONS,
            "Seleccionar"
        );

        const date = el("input");
        date.type = "date";

        const round = select(
            ROUND_OPTIONS,
            "Seleccionar"
        );

        const person = select(

            context.personnel
                .filter(
                    m => m.member_id !== member.member_id
                )
                .map(
                    m => [m.member_id, m.identifier]
                ),

            "No consta / no está en la lista"

        );

        const notes = el("textarea");

        notes.rows = 2;
        notes.maxLength = 1000;


        field(
            "natural_turn_status",
            "Turno natural de la vuelta actual",
            turn
        );

        field(
            "last_service_kind",
            "Último servicio como titular",
            kind
        );

        const dateField = field(
            "last_service_date",
            "Fecha del último servicio",
            date
        );

        const roundField = field(
            "last_service_round",
            "Vuelta del último servicio",
            round
        );

        const personField = field(
            "last_service_for_member_id",
            "A quién devolvió el servicio",
            person
        );

        const notesField = field(
            "individual_notes",
            "Observaciones",
            notes
        );

        notesField.classList.add(
            "initialization-individual-full"
        );


        function updateView() {

            const status = TURN_OPTIONS.find(
                ([value]) => value === turn.value
            );

            summary.textContent =

                member.identifier + " — " +

                (status?.[1] ?? "Por revisar");

            dateField.hidden =
                kind.value === "none";

            roundField.hidden =
                kind.value === "none";

            personField.hidden =
                kind.value !== "debt_repayment";

        }


        turn.addEventListener("change", () => {

            counter.natural_turn_status =
                turn.value || null;

            updateView();

            onChange();

        });


        kind.addEventListener("change", () => {

            counter.last_service_kind =
                kind.value || null;

            if (kind.value === "none") {

                counter.last_service_date = null;
                counter.last_service_round = null;

                date.value = "";
                round.value = "";

            }

            if (kind.value !== "debt_repayment") {

                counter.last_service_for_member_id = null;

                person.value = "";

            }

            updateView();

            onChange();

        });


        date.addEventListener("input", () => {

            counter.last_service_date =
                date.value || null;

            onChange();

        });


        round.addEventListener("change", () => {

            counter.last_service_round =
                round.value || null;

            onChange();

        });


        person.addEventListener("change", () => {

            counter.last_service_for_member_id =
                person.value || null;

            onChange();

        });


        notes.addEventListener("input", () => {

            counter.individual_notes =
                notes.value;

            onChange();

        });


        card.append(summary, grid);

        panel.appendChild(card);

        updateView();

    }

    return panel;

}
