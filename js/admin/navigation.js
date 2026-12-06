import {
    confirmNavigation,
    clearNavigationProtection
} from "../navigation-state.js";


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
    onSectionChange,
    initialSection = "dashboard"

) {

    let activeSection = null;

    const buttons = new Map();

    container.replaceChildren();

    container.setAttribute(
        "aria-label",
        "Menú de administración"
    );


    // ======================================
    // SELECCIONAR APARTADO
    // ======================================

    function selectSection(sectionId) {

        if (!buttons.has(sectionId)) {

            return false;

        }

        if (sectionId === activeSection) {

            return true;

        }

        if (
            activeSection !== null &&
            !confirmNavigation()
        ) {

            return false;

        }

        clearNavigationProtection();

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

        return true;

    }


    // ======================================
    // CREAR BOTONES DEL MENU
    // ======================================

    ADMIN_SECTIONS.forEach(section => {

        const button =
            document.createElement("button");

        button.type = "button";

        button.className = "admin-nav-button";

        const icon =
            document.createElement("span");

        icon.className = "admin-nav-icon";

        icon.textContent = section.icon;

        icon.setAttribute(
            "aria-hidden",
            "true"
        );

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


    // ======================================
    // RESTAURAR APARTADO INICIAL
    // ======================================

    const validInitialSection =
        buttons.has(initialSection)

            ? initialSection

            : "dashboard";


    selectSection(validInitialSection);


    return {

        selectSection,

        getActiveSection() {

            return activeSection;

        }

    };

}
