import { supabase } from "../supabase.js";

// ==========================================
// SERVICIOS - Gestion de servicios
// ==========================================

const SERVICE_STATUS = Object.freeze({

    draft: "Borrador",
    active: "Activo",
    archived: "Archivado"

});

// ==========================================
// CONSULTAR SERVICIOS
// ==========================================

export async function getServices() {

    const { data, error } = await supabase
        .from("services")
        .select("id, name, status, timezone, created_at")
        .order("name", { ascending: true });

    if (error) {

        throw error;

    }

    return data ?? [];

}

// ==========================================
// CREAR SERVICIO
// ==========================================

export async function createService(name) {

    const normalizedName = name.trim();

    if (!normalizedName) {

        throw new Error(
            "Introduce el nombre del servicio."
        );

    }

    if (normalizedName.length > 100) {

        throw new Error(
            "El nombre no puede superar los 100 caracteres."
        );

    }

    const { data, error } = await supabase.rpc(

        "create_service",

        {
            service_name: normalizedName
        }

    );

    if (error) {

        throw error;

    }

    if (!data) {

        throw new Error(
            "No se ha podido confirmar la creación."
        );

    }

    return data;

}

// ==========================================
// MOSTRAR LISTADO DE SERVICIOS
// ==========================================

export async function renderServicesList(
    container,
    onConfigure
) {

    const loading = document.createElement("p");

    loading.textContent = "Cargando servicios...";

    container.replaceChildren(loading);

    try {

        const services = await getServices();

        container.replaceChildren();

        if (services.length === 0) {

            const empty = document.createElement("p");

            empty.className = "section-placeholder";

            empty.textContent =
                "Todavía no hay servicios creados.";

            container.appendChild(empty);

            return;

        }

        const grid = document.createElement("div");

        grid.className = "services-grid";

        services.forEach(service => {

            const card = document.createElement("article");

            card.className = "service-card";

            const name = document.createElement("h3");

            name.textContent = service.name;

            const status = document.createElement("span");

            status.className =
                "service-status service-status-" +
                service.status;

            status.textContent =
                SERVICE_STATUS[service.status] ??
                "Estado desconocido";

            const timezone = document.createElement("small");

            timezone.textContent =
                "Zona horaria: " + service.timezone;

            const configure = document.createElement("button");

            configure.type = "button";

            configure.textContent = "Configurar servicio";

            const canConfigure =
                service.status === "draft" &&
                typeof onConfigure === "function";

            configure.disabled = !canConfigure;

            if (canConfigure) {

                configure.addEventListener("click", () => {

                    onConfigure(service.id);

                });

            }

            card.append(

                name,
                status,
                timezone,
                configure

            );

            grid.appendChild(card);

        });

        container.appendChild(grid);

    } catch (error) {

        const message = document.createElement("p");

        message.className = "status-error";

        message.textContent =
            "No se ha podido cargar el listado de servicios.";

        container.replaceChildren(message);

    }

}
