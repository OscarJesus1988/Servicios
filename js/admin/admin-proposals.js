import { supabase } from "../supabase.js";
import {
    confirmNavigation,
    setOperationInProgress
} from "../navigation-state.js";

const STATUS = {
    pending_review: "Pendiente de revisión",
    blocked: "Bloqueada",
    rejected: "Descartada",
    superseded: "Sustituida",
    published: "Publicada",
    generating: "Generándose",
    failed: "No generada"
};

const KIND = {
    natural: "Turno natural",
    absence_recovery: "Recuperación",
    debt_repayment: "Devolución de deuda",
    exchange_cover: "Intercambio",
    manual: "Nombramiento manual"
};

const PERIOD_STATUS = {
    proposed: "Nuevo",
    preserved: "Conservado",
    blocked: "Bloqueado"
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

function dateTime(value, timezone) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    const options = {
        timeZone: timezone,
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
    };

    try {
        return new Intl.DateTimeFormat("es-ES", options)
            .format(date).replace(",", "");
    } catch {
        return new Intl.DateTimeFormat("es-ES", {
            ...options,
            timeZone: "Europe/Madrid"
        }).format(date).replace(",", "");
    }
}

function readable(text) {
    return String(text ?? "")
        .replace(
            /\b(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2})?/g,
            "$3/$2/$1 $4:$5"
        )
        .replace(
            /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
            "[referencia]"
        );
}

function messageFor(error) {

    if (error?.code === "42501") {
        return "No tienes permisos para gestionar propuestas.";
    }

    if (error?.code === "40001") {
        return "Los datos han cambiado. Actualiza y vuelve a intentarlo.";
    }

    if (error?.code === "55P03" || error?.code === "57014") {
        return "Hay otra operación en curso. Actualiza la propuesta antes de volver a intentarlo.";
    }

    const message = error?.message ?? "";

    if ([
        "El servicio no esta activo",
        "No existen normas aplicables",
        "La propuesta no existe",
        "Esta propuesta ya no se puede descartar"
    ].some(prefix => message.startsWith(prefix))) {
        return readable(message);
    }

    return "No se ha podido confirmar la operación. Actualiza antes de volver a intentarlo.";
}

async function rpc(name, args) {
    const { data, error } = await supabase.rpc(name, args);

    if (error) throw error;

    if (data === null || typeof data !== "object") {
        throw new Error("Respuesta incorrecta");
    }

    return data;
}

function table(headers) {

    const wrapper = el("div", "proposal-table-wrap");
    const table = el("table", "proposal-table");
    const head = el("thead");
    const row = el("tr");

    for (const name of headers) {
        const th = el("th", "", name);
        th.scope = "col";
        row.append(th);
    }

    head.append(row);

    const body = el("tbody");

    table.append(head, body);
    wrapper.append(table);

    return { wrapper, body };
}

function statusBadge(value) {

    const known = Object.hasOwn(STATUS, value);

    return el(
        "span",
        "proposal-status proposal-status-" +
            (known ? value : "unknown"),
        known ? STATUS[value] : "No disponible"
    );
}

function summaryCards(summary = {}) {

    const grid = el("div", "proposal-summary");

    for (const [key, title] of [
        ["proposed", "Nuevos"],
        ["preserved", "Conservados"],
        ["blocked", "Bloqueados"]
    ]) {

        const card = el("div", "proposal-summary-card");

        card.append(
            el("strong", "", String(summary[key] ?? "—")),
            el("span", "", title)
        );

        grid.append(card);
    }

    return grid;
}

export function renderAdminProposals(
    container,
    serviceId,
    serviceName,
    onBack,
    serviceTimezone = "Europe/Madrid"
) {

    const section = el("section", "proposal-section");
    const heading = el("h2", "", "Propuestas de nombramiento");
    const subtitle = el("p", "schedule-range", serviceName);
    const content = el("div", "proposal-content");
    const notice = el("p", "proposal-notice");

    notice.setAttribute("role", "status");
    notice.setAttribute("aria-live", "polite");

    const actions = el("div", "proposal-actions");

    const back = button("Volver al cuadrante");
    const listButton = button("Volver al listado");
    const refresh = button("Actualizar");
    const generate = button("Generar propuesta", "");

    const discard = button(
        "Descartar propuesta",
        "proposal-discard-button"
    );

    const publish = button("Publicar cuadrante", "");

    actions.append(
        back,
        listButton,
        refresh,
        discard,
        generate,
        publish
    );

    section.append(
        heading,
        subtitle,
        content,
        notice,
        actions
    );

    container.replaceChildren(section);

    let items = [];
    let detail = null;
    let selectedId = null;
    let loading = false;
    let busy = false;
    let requestId = 0;
    let listReady = false;

    function notify(text = "", type = "success") {

        notice.textContent = text;

        notice.className = "proposal-notice" +
            (text ? " proposal-notice-" + type : "");

    }

    function updateButtons() {

        back.disabled = busy;

        listButton.hidden = !selectedId;
        listButton.disabled = busy;

        refresh.disabled = loading || busy;

        generate.disabled =
            busy ||
            loading ||
            (!selectedId && !listReady) ||
            (Boolean(selectedId) && !detail);

        discard.hidden = !detail ||
            !["pending_review", "blocked"].includes(detail.status);

        discard.disabled = loading || busy;

        publish.hidden =
            detail?.status !== "pending_review";

        publish.disabled =
            loading ||
            busy ||
            detail?.publication_check?.ready !== true ||
            detail?.is_stale === true ||
            detail?.has_started_periods === true;

        for (const control of content.querySelectorAll("button")) {
            control.disabled = loading || busy;
        }

    }

    function renderList() {

        content.replaceChildren();

        if (!items.length) {

            content.append(
                el(
                    "p",
                    "section-placeholder",
                    "Todavía no hay propuestas de nombramiento."
                )
            );

            return;
        }

        const current = items.find(p =>
            ["pending_review", "blocked", "generating"]
                .includes(p.status)
        );

        if (current) {

            const card = el("article", "proposal-card");
            const top = el("div", "proposal-card-heading");

            top.append(
                el("h3", "", "Propuesta actual"),
                statusBadge(current.status)
            );

            card.append(
                top,
                el(
                    "p",
                    "proposal-meta",
                    dateTime(current.forecast_start, serviceTimezone) +
                    " – " +
                    dateTime(current.forecast_end, serviceTimezone)
                ),
                summaryCards(current.summary)
            );

            if (current.is_stale) {

                card.append(
                    el(
                        "p",
                        "proposal-notice proposal-notice-warning",
                        "Los datos han cambiado. Genera una nueva propuesta."
                    )
                );

            }

            const review = button("Revisar propuesta", "");

            review.addEventListener("click", () =>
                loadDetail(current.id)
            );

            card.append(review);
            content.append(card);

        }

        const history = items.filter(p => p.id !== current?.id);

        if (!history.length) return;

        content.append(
            el("h3", "", "Historial de propuestas")
        );

        const { wrapper, body } = table([
            "Generada",
            "Previsión",
            "Estado",
            "Nuevos",
            "Acciones"
        ]);

        for (const item of history) {

            const row = el("tr");

            const status = el("td");
            status.append(statusBadge(item.status));

            const controls = el("td");
            const view = button("Ver");

            view.addEventListener("click", () =>
                loadDetail(item.id)
            );

            controls.append(view);

            row.append(
                el(
                    "td",
                    "",
                    dateTime(item.generated_at, serviceTimezone)
                ),
                el(
                    "td",
                    "",
                    dateTime(item.forecast_start, serviceTimezone) +
                    " – " +
                    dateTime(item.forecast_end, serviceTimezone)
                ),
                status,
                el(
                    "td",
                    "",
                    String(item.summary?.proposed ?? "—")
                ),
                controls
            );

            body.append(row);
        }

        content.append(wrapper);

    }

    function memberName(id) {

        if (!id) return "—";

        return detail?.member_identifiers?.[id] ||
            "No disponible";

    }

    function renderDetail() {

        content.replaceChildren();

        const schedule = detail.proposed_schedule ?? {};
        const timezone = schedule.timezone || serviceTimezone;

        const periods = Array.isArray(schedule.periods)
            ? schedule.periods
            : [];

        const box = el("article", "proposal-card");
        const top = el("div", "proposal-card-heading");

        top.append(
            el("h3", "", "Previsión del servicio"),
            statusBadge(detail.status)
        );

        box.append(
            top,
            el(
                "p",
                "proposal-meta",
                dateTime(detail.forecast_start, timezone) +
                " – " +
                dateTime(detail.forecast_end, timezone)
            ),
            el(
                "p",
                "proposal-meta",
                "Generada el " +
                dateTime(detail.generated_at, timezone)
            ),
            summaryCards(detail.validation_results)
        );

        if (["pending_review", "blocked"].includes(detail.status)) {

            if (detail.is_stale) {

                box.append(
                    el(
                        "p",
                        "proposal-notice proposal-notice-warning",
                        "Esta propuesta está desactualizada. Genera otra antes de continuar."
                    )
                );

            }

            if (detail.has_started_periods) {

                box.append(
                    el(
                        "p",
                        "proposal-notice proposal-notice-warning",
                        "Algún periodo propuesto ya ha comenzado. Genera una nueva previsión."
                    )
                );

            }

            box.append(
                el(
                    "p",
                    "proposal-meta",
                    "Los nombramientos nuevos todavía no están publicados."
                )
            );

        }

        if (detail.status === "pending_review") {

            const check = detail.publication_check;

            box.append(
                el(
                    "p",
                    "proposal-notice proposal-notice-" +
                        (check?.ready === true
                            ? "success"
                            : "warning"),

                    check?.ready === true
                        ? "Propuesta preparada para publicar."
                        : readable(
                            check?.message ||
                            "No se ha podido comprobar si la propuesta se puede publicar."
                        )
                )
            );

        }

        if (detail.status === "published") {

            box.append(
                el(
                    "p",
                    "proposal-notice proposal-notice-success",
                    "Los nombramientos nuevos ya se han incorporado al cuadrante."
                )
            );

        }

        content.append(box);

        const { wrapper, body } = table([
            "Tipo",
            "Inicio",
            "Fin",
            "Titular",
            "Imaginaria",
            "Motivo",
            "Estado"
        ]);

        const skipped = [];

        for (const period of periods) {

            const proposal = period.proposal ?? {};

            const appointments = Array.isArray(period.appointments)
                ? period.appointments
                : [];

            const holder = appointments.find(
                a => a.role === "holder"
            );

            const backup = appointments.find(
                a => a.role === "backup"
            );

            const state = proposal.status;

            const row = el(
                "tr",
                "proposal-period-" +
                    (Object.hasOwn(PERIOD_STATUS, state)
                        ? state
                        : "unknown")
            );

            const holderName =
                proposal.holder_identifier ||
                memberName(holder?.member_id);

            const backupName =
                proposal.backup_identifier ||
                memberName(backup?.member_id);

            const kind =
                proposal.assignment_kind ||
                holder?.assignment_reason?.assignment_kind;

            row.append(
                el(
                    "td",
                    "",
                    period.type_name || "Servicio"
                ),
                el(
                    "td",
                    "",
                    dateTime(period.starts_at, timezone)
                ),
                el(
                    "td",
                    "",
                    dateTime(period.ends_at, timezone)
                ),
                el(
                    "td",
                    "proposal-person",
                    holderName +
                    (proposal.holder_group === "extraordinary"
                        ? " (Ext.)"
                        : "")
                ),
                el(
                    "td",
                    "proposal-person",
                    backupName +
                    (proposal.backup_group === "extraordinary"
                        ? " (Ext.)"
                        : "")
                ),
                el(
                    "td",
                    "",
                    KIND[kind] || "—"
                ),
                el(
                    "td",
                    "",
                    detail.status === "published" &&
                    state === "proposed"
                        ? "Publicado"
                        : PERIOD_STATUS[state] || "Revisar"
                )
            );

            body.append(row);

            for (const turn of proposal.skipped_turns ?? []) {

                skipped.push(
                    memberName(turn.member_id) + " · " +
                    (period.type_name || "Servicio") + " · " +
                    dateTime(period.starts_at, timezone) + " · " +
                    (turn.qualified_absence
                        ? "Ausencia prolongada: reconocimiento previsto"
                        : "Recuperación prevista por ausencia")
                );

            }

        }

        if (periods.length) {

            content.append(wrapper);

        } else {

            content.append(
                el(
                    "p",
                    "section-placeholder",
                    "No hay periodos previstos."
                )
            );

        }

        function appendMessages(title, messages, type) {

            if (!messages.length) return;

            const panel = el(
                "section",
                "proposal-message-panel proposal-message-panel-" +
                    type
            );

            const list = el("ul");

            panel.append(el("h3", "", title));

            for (const message of messages) {
                list.append(el("li", "", readable(message)));
            }

            panel.append(list);
            content.append(panel);

        }

        appendMessages(
            "Incidencias que impiden continuar",
            (detail.blockers ?? [])
                .filter(b => !b.resolved_at)
                .map(b => b.description),
            "error"
        );

        appendMessages(
            "Avisos",
            (detail.warnings ?? [])
                .map(w => w.message)
                .filter(Boolean),
            "warning"
        );

        appendMessages(
            "Recuperaciones y reconocimientos previstos",
            skipped,
            "info"
        );

    }

    async function loadList(keepNotice = false) {

        const request = ++requestId;

        if (!keepNotice) notify();

        selectedId = null;
        detail = null;
        listReady = false;
        loading = true;

        content.replaceChildren(
            el("p", "", "Cargando propuestas…")
        );

        updateButtons();

        try {

            const data = await rpc(
                "get_admin_schedule_proposals",
                {
                    target_service_id: serviceId
                }
            );

            if (
                !section.isConnected ||
                request !== requestId
            ) return;

            if (!Array.isArray(data)) {
                throw new Error("Respuesta incorrecta");
            }

            items = data;
            listReady = true;

            renderList();

        } catch (error) {

            if (
                !section.isConnected ||
                request !== requestId
            ) return;

            content.replaceChildren();

            notify(messageFor(error), "error");

        } finally {

            if (
                section.isConnected &&
                request === requestId
            ) {
                loading = false;
                updateButtons();
            }

        }

    }

    async function loadDetail(id, keepNotice = false) {

        const request = ++requestId;

        if (!keepNotice) notify();

        selectedId = id;
        detail = null;
        loading = true;

        content.replaceChildren(
            el("p", "", "Cargando propuesta…")
        );

        updateButtons();

        try {

            const data = await rpc(
                "get_admin_schedule_proposal",
                {
                    target_proposal_id: id
                }
            );

            if (
                !section.isConnected ||
                request !== requestId
            ) return;

            if (
                data.id !== id ||
                data.service_id !== serviceId
            ) {
                throw new Error("Respuesta incorrecta");
            }

            if (data.status === "pending_review") {

                try {

                    const check = await rpc(
                        "check_admin_schedule_proposal_publication",
                        {
                            target_proposal_id: id
                        }
                    );

                    if (typeof check.ready !== "boolean") {
                        throw new Error("Respuesta incorrecta");
                    }

                    data.publication_check = check;

                } catch {

                    data.publication_check = {
                        ready: false,
                        message:
                            "No se ha podido comprobar la publicación. Pulsa Actualizar."
                    };

                }

            }

            if (
                !section.isConnected ||
                request !== requestId
            ) return;

            detail = data;

            renderDetail();

        } catch (error) {

            if (
                !section.isConnected ||
                request !== requestId
            ) return;

            content.replaceChildren();

            notify(messageFor(error), "error");

        } finally {

            if (
                section.isConnected &&
                request === requestId
            ) {

                loading = false;

                updateButtons();

            }

        }

    }

    async function runMutation(action) {

        if (
            busy ||
            loading ||
            !confirmNavigation()
        ) return;

        busy = true;

        setOperationInProgress(true);

        notify();
        updateButtons();

        try {

            await action();

        } catch (error) {

            if (section.isConnected) {
                notify(messageFor(error), "error");
            }

        } finally {

            if (section.isConnected) {

                busy = false;

                setOperationInProgress(false);

                updateButtons();

            }

        }

    }

    back.addEventListener("click", () => {

        if (!busy && confirmNavigation()) {

            requestId++;

            onBack();

        }

    });

    listButton.addEventListener("click", () => {

        if (!busy) loadList();

    });

    refresh.addEventListener("click", () => {

        if (busy || loading) return;

        if (selectedId) loadDetail(selectedId);
        else loadList();

    });

    generate.addEventListener("click", () => {

        if (busy || loading) return;

        const confirmed = window.confirm(
            "Se guardará una nueva propuesta y se sustituirá la anterior si existe. " +
            "El cuadrante publicado no cambiará. ¿Continuar?"
        );

        if (!confirmed) return;

        runMutation(async () => {

            generate.textContent = "Generando…";

            try {

                const data = await rpc(
                    "generate_admin_schedule_proposal",
                    {
                        target_service_id: serviceId
                    }
                );

                if (!section.isConnected) return;

                if (!data.id) {
                    throw new Error("Respuesta incorrecta");
                }

                notify(
                    data.status === "blocked"
                        ? "Propuesta guardada con incidencias. Revisa los detalles."
                        : "Propuesta guardada correctamente. No se ha publicado.",

                    data.status === "blocked"
                        ? "warning"
                        : "success"
                );

                await loadDetail(data.id, true);

            } finally {

                generate.textContent = "Generar propuesta";

            }

        });

    });

    discard.addEventListener("click", () => {

        if (busy || loading || !detail) return;

        const id = detail.id;

        if (!window.confirm(
            "¿Descartar esta propuesta? El cuadrante publicado no se modificará."
        )) return;

        runMutation(async () => {

            await rpc(
                "discard_admin_schedule_proposal",
                {
                    target_proposal_id: id,
                    supplied_notes: null
                }
            );

            if (!section.isConnected) return;

            notify("Propuesta descartada correctamente.");

            await loadList(true);

        });

    });

    publish.addEventListener("click", () => {

        if (
            busy ||
            loading ||
            detail?.status !== "pending_review" ||
            detail.publication_check?.ready !== true ||
            detail.is_stale ||
            detail.has_started_periods
        ) return;

        const id = detail.id;

        const count = detail.validation_results?.proposed;

        if (!window.confirm(

            "Se publicarán " + count +
            " periodos nuevos, cada uno con titular e imaginaria. " +

            "Los periodos que ya estaban publicados se conservarán. " +

            "Esta publicación no se puede deshacer desde esta pantalla. " +

            "¿Quieres publicar el cuadrante?"

        )) return;

        runMutation(async () => {

            publish.textContent = "Publicando…";

            try {

                const data = await rpc(
                    "publish_admin_schedule_proposal",
                    {
                        target_proposal_id: id
                    }
                );

                if (!section.isConnected) return;

                if (
                    data.id !== id ||
                    data.status !== "published"
                ) {
                    throw new Error("Respuesta incorrecta");
                }

                notify(
                    "Cuadrante publicado correctamente. " +
                    "Nuevos periodos: " +
                    data.new_periods +
                    "."
                );

                await loadDetail(id, true);

            } catch (error) {

                if (!section.isConnected) return;

                await loadDetail(id);

                if (section.isConnected) {

                    notify(messageFor(error), "error");

                }

            } finally {

                publish.textContent = "Publicar cuadrante";

            }

        });

    });

    loadList();

}
