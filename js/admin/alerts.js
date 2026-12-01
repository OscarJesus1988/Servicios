import { supabase } from "../supabase.js";

// ==========================================
// SERVICIOS - Alertas del administrador
// ==========================================

const ALERT_TYPES = [

    {
        table: "deductions",
        filter: query => query.eq("status", "pending"),
        title: "Deducciones pendientes",
        priority: "warning"
    },

    {
        table: "service_change_requests",
        filter: query => query.eq(
            "status",
            "pending_administrator"
        ),
        title: "Cambios pendientes de autorización",
        priority: "warning"
    },

    {
        table: "schedule_proposals",
        filter: query => query.eq("status", "blocked"),
        title: "Propuestas de nombramientos bloqueadas",
        priority: "critical"
    },

    {
        table: "service_conflicts",
        filter: query => query.eq("status", "pending"),
        title: "Conflictos entre servicios",
        priority: "critical"
    },

    {
        table: "appointments",
        filter: query => query
            .eq("status", "published")
            .is("confirmed_at", null),
        title: "Nombramientos sin confirmar",
        priority: "info"
    }

];

// ==========================================
// CONSULTAR ALERTAS
// ==========================================

async function getAlerts() {

    const results = await Promise.allSettled(

        ALERT_TYPES.map(async alert => {

            let query = supabase
                .from(alert.table)
                .select("id", {
                    count: "exact",
                    head: true
                });

            query = alert.filter(query);

            const { count, error } = await query;

            if (error || count === null) {

                throw new Error(
                    "No se ha podido consultar la alerta."
                );

            }

            return {
                ...alert,
                count
            };

        })

    );

    const alerts = results
        .filter(result => result.status === "fulfilled")
        .map(result => result.value)
        .filter(alert => alert.count > 0);

    const priorities = {
        critical: 0,
        warning: 1,
        info: 2
    };

    alerts.sort(
        (a, b) =>
            priorities[a.priority] -
            priorities[b.priority]
    );

    return {

        alerts,

        incomplete: results.some(
            result => result.status === "rejected"
        )

    };

}

// ==========================================
// MOSTRAR ALERTAS
// ==========================================

export async function renderAlerts(container) {

    const section = document.createElement("section");

    section.className = "alerts-section";

    const heading = document.createElement("h3");

    heading.textContent = "Alertas";

    const content = document.createElement("div");

    content.className = "alerts-content";

    content.setAttribute("aria-live", "polite");

    content.textContent = "Comprobando alertas...";

    section.append(heading, content);

    container.appendChild(section);

    try {

        const { alerts, incomplete } = await getAlerts();

        content.replaceChildren();

        alerts.forEach(alert => {

            const item = document.createElement("div");

            item.className =
                `alert-item alert-${alert.priority}`;

            const title = document.createElement("span");

            title.textContent = alert.title;

            const count = document.createElement("strong");

            count.textContent = String(alert.count);

            item.append(title, count);

            content.appendChild(item);

        });

        if (incomplete) {

            const message = document.createElement("p");

            message.className = "status-error";

            message.textContent =
                "No se han podido comprobar todas las alertas.";

            content.appendChild(message);

        } else if (alerts.length === 0) {

            const message = document.createElement("p");

            message.className = "alerts-empty";

            message.textContent =
                "No hay alertas pendientes.";

            content.appendChild(message);

        }

    } catch (error) {

        content.className = "status-error";

        content.textContent =
            "No se han podido consultar las alertas.";

    }

}
