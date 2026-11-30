import { supabase } from "../supabase.js";

// ==========================================
// SERVICIOS - Panel de administracion
// ==========================================

async function countRecords(table, filters) {

    let query = supabase
        .from(table)
        .select("id", {
            count: "exact",
            head: true
        });

    if (filters) {

        query = filters(query);

    }

    const { count, error } = await query;

    if (error) {

        throw error;

    }

    return count ?? 0;

}

// ==========================================
// OBTENER INDICADORES
// ==========================================

export async function getDashboardIndicators() {

    const results = await Promise.allSettled([

        countRecords(
            "services",
            query => query.eq("status", "active")
        ),

        countRecords(
            "workers",
            query => query.eq("active", true)
        ),

        countRecords(
            "deductions",
            query => query.eq("status", "pending")
        ),

        countRecords(
            "service_change_requests",
            query => query.eq(
                "status",
                "pending_administrator"
            )
        ),

        countRecords(
            "appointments",
            query => query
                .eq("status", "published")
                .is("confirmed_at", null)
        ),

        countRecords(
            "schedule_proposals",
            query => query.in("status", [
                "pending_review",
                "blocked"
            ])
        )

    ]);

    const indicators = [

        {
            id: "active-services",
            title: "Servicios activos",
            icon: "▦"
        },

        {
            id: "active-workers",
            title: "Personal activo",
            icon: "♟"
        },

        {
            id: "pending-deductions",
            title: "Deducciones pendientes",
            icon: "☷"
        },

        {
            id: "pending-changes",
            title: "Cambios pendientes de autorización",
            icon: "⇄"
        },

        {
            id: "unconfirmed-appointments",
            title: "Nombramientos sin confirmar",
            icon: "◷"
        },

        {
            id: "pending-proposals",
            title: "Propuestas pendientes",
            icon: "▤"
        }

    ];

    return indicators.map((indicator, index) => ({

        ...indicator,

        value: results[index].status === "fulfilled"
            ? results[index].value
            : null

    }));

}

// ==========================================
// MOSTRAR INDICADORES
// ==========================================

export async function renderDashboard(container) {

    const heading = document.createElement("h2");

    heading.textContent = "Panel de administración";

    const grid = document.createElement("div");

    grid.className = "dashboard-grid";

    const loading = document.createElement("p");

    loading.textContent = "Cargando indicadores...";

    container.replaceChildren(heading, loading, grid);

    const indicators = await getDashboardIndicators();

    loading.remove();

    indicators.forEach(indicator => {

        const card = document.createElement("article");

        card.className = "dashboard-card";

        const icon = document.createElement("span");

        icon.className = "dashboard-card-icon";

        icon.textContent = indicator.icon;

        icon.setAttribute("aria-hidden", "true");

        const value = document.createElement("strong");

        value.className = "dashboard-card-value";

        value.textContent = indicator.value === null
            ? "—"
            : String(indicator.value);

        const title = document.createElement("span");

        title.className = "dashboard-card-title";

        title.textContent = indicator.title;

        card.append(icon, value, title);

        if (indicator.value === null) {

            const error = document.createElement("small");

            error.className = "status-error";

            error.textContent = "Dato no disponible";

            card.appendChild(error);

        }

        grid.appendChild(card);

    });

}
