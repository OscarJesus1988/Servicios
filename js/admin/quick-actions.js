// ==========================================
// SERVICIOS - Acciones rapidas
// ==========================================

const QUICK_ACTIONS = Object.freeze([

    {
        id: "create-service",
        title: "Crear nuevo servicio",
        description: "Configurar un nuevo servicio",
        icon: "+"
    },

    {
        id: "add-worker",
        title: "Añadir trabajador",
        description: "Incorporar personal al sistema",
        icon: "♟"
    },

    {
        id: "register-deduction",
        title: "Registrar deducción",
        description: "Gestionar ausencias del personal",
        icon: "☷"
    },

    {
        id: "generate-proposal",
        title: "Generar propuesta",
        description: "Preparar nuevos nombramientos",
        icon: "▤"
    }

]);

export function renderQuickActions(
    container,
    handlers = {}
) {

    const section = document.createElement("section");

    section.className = "quick-actions-section";

    const heading = document.createElement("h3");

    heading.textContent = "Acciones rápidas";

    const grid = document.createElement("div");

    grid.className = "quick-actions-grid";

    QUICK_ACTIONS.forEach(action => {

        const button = document.createElement("button");

        button.type = "button";

        button.className = "quick-action-button";

        const icon = document.createElement("span");

        icon.className = "quick-action-icon";

        icon.textContent = action.icon;

        icon.setAttribute("aria-hidden", "true");

        const title = document.createElement("strong");

        title.textContent = action.title;

        const description = document.createElement("small");

        description.textContent = action.description;

        button.append(icon, title, description);

        const handler = handlers[action.id];

        if (typeof handler === "function") {

            button.addEventListener("click", handler);

        } else {

            button.disabled = true;

            const status = document.createElement("small");

            status.textContent = "Próximamente";

            button.appendChild(status);

        }

        grid.appendChild(button);

    });

    section.append(heading, grid);

    container.appendChild(section);

}
