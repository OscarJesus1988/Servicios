// ==========================================
// SERVICIOS - Navegacion del administrador
// ==========================================

export const ADMIN_SECTIONS = Object.freeze([

    Object.freeze({
        id: "dashboard",
        title: "Panel",
        icon: "▦"
    }),

    Object.freeze({
        id: "schedule",
        title: "Cuadrante",
        icon: "▤"
    }),

    Object.freeze({
        id: "requests",
        title: "Solicitudes",
        icon: "☷"
    }),

    Object.freeze({
        id: "personnel",
        title: "Personal",
        icon: "♟"
    }),

    Object.freeze({
        id: "management",
        title: "Gestión",
        icon: "⚙"
    })

]);

export function createAdminNavigation(
    container,
    onSectionChange
) {

    let activeSection = "dashboard";

    const buttons = new Map();

    container.replaceChildren();

    container.setAttribute(
        "aria-label",
        "Menú de administración"
    );

    function selectSection(sectionId) {

        if (!buttons.has(sectionId)) {
            return;
        }

        activeSection = sectionId;

        buttons.forEach((button, id) => {

            const selected = id === sectionId;

            button.classList.toggle(
                "active",
                selected
            );

            if (selected) {

                button.setAttribute(
                    "aria-current",
                    "page"
                );

            } else {

                button.removeAttribute(
                    "aria-current"
                );

            }

        });

        onSectionChange(sectionId);

    }

    ADMIN_SECTIONS.forEach(section => {

        const button =
            document.createElement("button");

        button.type = "button";

        button.className = "admin-nav-button";

        const icon =
            document.createElement("span");

        icon.className = "admin-nav-icon";

        icon.textContent = section.icon;

        icon.setAttribute("aria-hidden", "true");

        const label =
            document.createElement("span");

        label.textContent = section.title;

        button.append(icon, label);

        button.addEventListener("click", () => {

            selectSection(section.id);

        });

        buttons.set(section.id, button);

        container.appendChild(button);

    });

    selectSection(activeSection);

    return {

        selectSection,

        getActiveSection() {

            return activeSection;

        }

    };

}
