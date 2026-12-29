import { supabase } from "../supabase.js";

import {
    setOperationInProgress
} from "../navigation-state.js";

import {
    getInitializationErrorMessage
} from "./initialization.js";


function el(tag, className = "", text = "") {

    const node = document.createElement(tag);

    node.className = className;

    node.textContent = text;

    return node;

}


function button(text, className = "") {

    const node = el("button", className, text);

    node.type = "button";

    return node;

}


function humanError(value) {

    return String(value).replace(

        /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,

        "[referencia no disponible]"

    );

}


export function renderServiceActivationForm(
    container,
    serviceId,
    onBack
) {

    let busy = false;

let review = null;

let simulatedReview = null;


    const section = el(

        "section",

"service-form-section initialization-section activation-section"

    );


    const heading = el(

        "h2",

        "",

        "Validación y activación"

    );


    const description = el(

        "p",

        "initialization-help",

        "Las comprobaciones de este apartado se realizan sobre el último borrador guardado."

    );


    const content = el(

        "div",

        "initialization-panel"

    );


    const simulationResult = el(
    "div",
    "initialization-panel"
);

simulationResult.hidden = true;


const message = el("p");

message.setAttribute("role", "status");


    const actions = el(
        "div",
        "service-form-actions"
    );


    const back = button(

        "Paso anterior",

        "secondary-button"

    );


    const refresh = button(

        "Actualizar comprobación",

        "secondary-button"

    );


    const validate = button(
        "Validar borrador"
    );


   const simulate = button(
    "Simular activación"
);

const activate = button(
    "Activar servicio"
);

    activate.disabled = true;

    activate.title =
        "La aplicación definitiva aún no está habilitada.";


   actions.append(
    back,
    refresh,
    validate,
    simulate,
    activate
);


    section.append(
    heading,
    description,
    content,
    simulationResult,
    message,
    actions
);


    container.replaceChildren(section);


    const counts = [

        ["ordinary", "Trabajadores ordinarios"],

        ["extraordinary", "Trabajadores extraordinarios"],

        ["types", "Tipos de servicio activos"],

        ["counters", "Contadores individuales"],

        ["rotations", "Rotaciones"],

        ["appointments", "Periodos ya nombrados"],

        ["debts", "Deudas iniciales"],

        ["reserved_debts", "Devoluciones ya nombradas"],

        ["pending_recoveries", "Recuperaciones pendientes"],

        ["reserved_recoveries", "Recuperaciones pendientes ya nombradas"],

        ["planned_recoveries", "Recuperaciones por ausencias futuras"]

    ];


    function showMessage(
        text = "",
        isError = false
    ) {

        message.textContent = text;

        message.className = isError
            ? "status-error"
            : "status-success";

    }


function simulationMatchesReview() {

    return Boolean(

        review?.ready &&

        review.validated &&

        simulatedReview &&

        simulatedReview.initialization_id ===
            review.initialization_id &&

        simulatedReview.updated_at ===
            review.updated_at &&

        simulatedReview.fingerprint ===
            review.fingerprint

    );

}


function updateButtons() {

        back.disabled = busy;

refresh.disabled = busy;

simulate.disabled =
    busy || !review?.validated;


activate.disabled =
    busy || !simulationMatchesReview();


activate.title =

    review?.service_status === "active"

        ? "El servicio ya está activo."

        : !simulationMatchesReview()

            ? "Primero valida el borrador y realiza una simulación correcta."

            : "Aplicar definitivamente la situación inicial.";

        validate.disabled =

            busy ||

            !review?.ready ||

            review.validated;

    }


    function renderReview() {

        content.replaceChildren();


        content.append(
            el("h3", "", review.service_name)
        );


        const status =

            review.service_status === "active"

                ? "Servicio activo"

                : review.service_status === "archived"

                    ? "Servicio archivado"

                    : review.validated

                        ? "Borrador validado"

                        : review.initialization_id

                            ? "Pendiente de validación"

                            : "Sin borrador guardado";


        content.append(

            el(
    "span",

    review.validated ||
    review.service_status === "active"

        ? "activation-status activation-status-success"

        : "activation-status activation-status-pending",

    status
)

        );


if (review.service_status === "active") {

    content.append(

        el(

            "p",

            "initialization-help",

            "Este resumen corresponde a la situación inicial aplicada, no a los contadores actuales."

        ),

        el(

            "p",

            review.generation_authorized_at

                ? "status-success"

                : "initialization-help",

            review.generation_authorized_at

                ? "Generación automática autorizada."

                : "Generación automática pendiente de autorización."

        )

    );

}


if (review.effective_at) {

            const date = new Intl.DateTimeFormat(

                "es-ES",

                {

                    timeZone: review.timezone,

                    day: "2-digit",

month: "2-digit",

year: "numeric",

hour: "2-digit",

minute: "2-digit",

hourCycle: "h23"

                }

            ).format(new Date(review.effective_at));


            content.append(

                el(
                    "p",
                    "",
                    "Fecha de inicio: " + date
                )

            );

        }


        const wrapper = el(

            "div",

            "initialization-table-wrapper"

        );


        const table = el(

            "table",

"initialization-table activation-summary-table"

        );


        const body = el("tbody");


        for (const [key, label] of counts) {

            const row = el("tr");

            const name = el("th", "", label);

            name.scope = "row";


            row.append(

                name,

                el(

                    "td",

                    "",

                    String(review.summary[key] ?? "—")

                )

            );


            body.append(row);

        }


        table.append(body);

        wrapper.append(table);

        content.append(wrapper);


        function list(title, items, className) {

            if (!items.length) return;


            const panel = el("div", className);

            panel.append(
                el("h3", "", title)
            );


            const ul = el("ul");


            for (const item of items) {

                ul.append(
                    el("li", "", humanError(item))
                );

            }


            panel.append(ul);

            content.append(panel);

        }


        list(

            "Datos que debes revisar",

            review.errors,

            "initialization-validation-error"

        );


        list(

            "Avisos",

            review.warnings,

            "initialization-help"

        );


        if (review.ready) {

            content.append(

                el(

                    "p",

                    "status-success activation-review-success",

review.validated

                        ? "El borrador está validado. Aún no se ha aplicado."

                        : "Las comprobaciones son correctas. Puedes validar el borrador."

                )

            );

        }

    }


    async function run(
        confirmValidation = false
    ) {

        if (busy) return;


        if (

            confirmValidation &&

            (!review?.ready || review.validated)

        ) {

            return;

        }


simulatedReview = null;

simulationResult.hidden = true;

simulationResult.replaceChildren();


const previousReview = review;


        busy = true;

        setOperationInProgress(true);

        updateButtons();


        showMessage(

            confirmValidation

                ? "Validando borrador..."

                : "Comprobando datos..."

        );


        try {

            const { data, error } = await supabase.rpc(

                "review_service_activation",

                {

                    target_service_id: serviceId,

                    confirm_validation:
                        confirmValidation,

                    expected_initialization_id:

                        confirmValidation

                            ? previousReview.initialization_id

                            : null,

                    expected_updated_at:

                        confirmValidation

                            ? previousReview.updated_at

                            : null,

                    expected_fingerprint:

                        confirmValidation

                            ? previousReview.fingerprint

                            : null

                }

            );


            if (error) throw error;


            if (

                !data ||

                typeof data.ready !== "boolean" ||

                typeof data.validated !== "boolean" ||

                !Array.isArray(data.errors) ||

                !Array.isArray(data.warnings) ||

                !data.summary

            ) {

                throw new Error(

                    "No se ha podido confirmar la revisión del borrador."

                );

            }


            if (!section.isConnected) return;


            review = data;

            renderReview();


            showMessage(

                confirmValidation

                    ? review.validated

                        ? "Borrador validado correctamente. El servicio sigue en borrador."

                        : "No se ha validado. Revisa los datos indicados."

                    : "",

                confirmValidation && !review.validated

            );


        } catch (error) {

            if (!section.isConnected) return;


            review = null;


            content.replaceChildren(

                el(

                    "p",

                    "",

                    "Actualiza la comprobación para volver a revisar los datos."

                )

            );


            showMessage(

                getInitializationErrorMessage(error),

                true

            );


        } finally {

            busy = false;


            if (section.isConnected) {

                setOperationInProgress(false);

                updateButtons();

            }

        }

    }


    back.addEventListener("click", () => {

        if (!busy) onBack();

    });


    async function runSimulation() {

    if (busy || !review?.validated) {
        return;
    }

    simulatedReview = null;


    const previousReview = review;


    busy = true;

    setOperationInProgress(true);

    updateButtons();


    simulationResult.hidden = true;

    simulationResult.replaceChildren();


    showMessage(
        "Simulando la activación..."
    );


    try {

        const { data, error } = await supabase.rpc(

            "simulate_service_activation",

            {

                target_service_id: serviceId,

                expected_initialization_id:
                    previousReview.initialization_id,

                expected_updated_at:
                    previousReview.updated_at,

                expected_fingerprint:
                    previousReview.fingerprint

            }

        );


        if (error) throw error;


        if (

            !data ||

            data.simulated !== true ||

            data.rollback_confirmed !== true ||

            data.service_status !== "draft" ||

            !data.counts

        ) {

            throw new Error(
                "No se ha podido confirmar la simulación."
            );

        }


        if (!section.isConnected) return;


        const simulationCounts = [

            ["counters", "Contadores aplicados"],

            ["rotations", "Rotaciones aplicadas"],

            ["debts", "Deudas incorporadas"],

            ["recoveries", "Recuperaciones incorporadas"],

            ["periods", "Periodos incorporados"],

            ["appointments", "Nombramientos incorporados"],

            ["scheduled_debts", "Deudas reservadas"],

            ["scheduled_recoveries", "Recuperaciones reservadas"],

            ["planned_recoveries", "Recuperaciones futuras previstas"]

        ];


        simulationResult.append(

            el(
                "h3",
                "",
                "Resultado de la simulación"
            )

        );


        const wrapper = el(
            "div",
            "initialization-table-wrapper"
        );


        const table = el(

            "table",

            "initialization-table activation-summary-table"

        );


        const body = el("tbody");


        for (const [key, label] of simulationCounts) {

            const row = el("tr");

            const name = el("th", "", label);

            name.scope = "row";

            row.append(

                name,

                el(
                    "td",
                    "",
                    String(data.counts[key] ?? "—")
                )

            );

            body.append(row);

        }


        table.append(body);

        wrapper.append(table);

        simulationResult.append(wrapper);


        simulationResult.append(

            el(

                "p",

                "status-success activation-review-success",

                "Simulación correcta. Todos los cambios se han revertido y el servicio sigue en borrador."

            )

        );


simulatedReview = previousReview;

simulationResult.hidden = false;


        showMessage(
            "La simulación ha terminado correctamente."
        );


    } catch (error) {

        if (!section.isConnected) return;


        review = null;


        content.replaceChildren(

            el(
                "p",
                "",
                "Actualiza la comprobación antes de volver a simular."
            )

        );


        showMessage(
            getInitializationErrorMessage(error),
            true
        );


    } finally {

        busy = false;


        if (section.isConnected) {

            setOperationInProgress(false);

            updateButtons();

        }

    }

}


async function runActivation() {

    if (
        busy ||
        !simulationMatchesReview()
    ) {
        return;
    }


    const confirmation = window.prompt(

        "Vas a activar definitivamente el servicio «" +

        review.service_name +

        "».\n\n" +

        "Se aplicarán todos los datos iniciales y los nombramientos pasarán a estar publicados en la aplicación.\n\n" +

        "Esta operación no se puede deshacer desde el asistente.\n\n" +

        "Escribe ACTIVAR para confirmar."

    );


    if (confirmation?.trim() !== "ACTIVAR") {

        return;

    }


    const previousReview = review;


    busy = true;

    setOperationInProgress(true);

    updateButtons();


    showMessage(
        "Activando servicio..."
    );


    try {

        const { data, error } = await supabase.rpc(

            "activate_service",

            {

                target_service_id: serviceId,

                expected_initialization_id:
                    previousReview.initialization_id,

                expected_updated_at:
                    previousReview.updated_at,

                expected_fingerprint:
                    previousReview.fingerprint,

                confirmation_text:
                    "ACTIVAR"

            }

        );


        if (error) throw error;


        if (

            !data ||

            data.service_status !== "active" ||

            !data.baseline_id ||

            !data.counts

        ) {

            throw new Error(
                "No se ha podido confirmar la activación."
            );

        }


        if (!section.isConnected) return;


        simulatedReview = null;

        simulationResult.hidden = true;

        simulationResult.replaceChildren();


        review = {

            ...previousReview,

            service_status: "active",

            initialization_status: "applied",

            generation_authorized_at: null,

            ready: false,

            validated: false

        };


        renderReview();


        showMessage(

            "Servicio activado correctamente. La generación automática todavía no está autorizada."

        );


    } catch (error) {

        if (!section.isConnected) return;


        simulatedReview = null;

        review = null;


        simulationResult.hidden = true;

        simulationResult.replaceChildren();


        content.replaceChildren(

            el(

                "p",

                "",

                "Actualiza la comprobación para conocer el estado real del servicio antes de volver a intentarlo."

            )

        );


        showMessage(

            getInitializationErrorMessage(error),

            true

        );


    } finally {

        busy = false;


        if (section.isConnected) {

            setOperationInProgress(false);

            updateButtons();

        }

    }

}


activate.addEventListener(

    "click",

    () => void runActivation()

);


simulate.addEventListener(

    "click",

    () => void runSimulation()

);


refresh.addEventListener(
    "click",
    () => void run()
);


    validate.addEventListener(
        "click",
        () => void run(true)
    );


    updateButtons();

    void run();

}
