import {
    ADMIN_SECTIONS,
    createAdminNavigation
} from "./navigation.js";

import {
    renderDashboard
} from "./dashboard.js";

import {
    renderQuickActions
} from "./quick-actions.js";

import {
    renderAlerts
} from "./alerts.js";

// ==========================================
// SERVICIOS - Panel principal del administrador
// ==========================================

let currentPanel = null;

// ==========================================
// CREAR PANEL DE ADMINISTRACION
// ==========================================

export function mountAdminPanel(container) {

    unmountAdminPanel();

    const layout = document.createElement("div");

    layout.className = "admin-layout";

    const navigation = document.createElement("nav");

    navigation.className = "admin-navigation";

    const content = document.createElement("section");

    content.className = "admin-content";

    layout.append(navigation, content);

    container.replaceChildren(layout);

    currentPanel = layout;

    // ======================================
    // CAMBIAR DE APARTADO
    // ======================================

    async function showSection(sectionId) {

        const section = ADMIN_SECTIONS.find(
            item => item.id === sectionId
        );

        if (!section) return;

        const sectionContent =
            document.createElement("div");

        sectionContent.className =
            "admin-section-content";

        content.replaceChildren(sectionContent);

        try {

            if (sectionId === "dashboard") {

                await renderDashboard(sectionContent);

                renderQuickActions(sectionContent);
            
                await renderAlerts(sectionContent);

                return;

            }

            const heading =
                document.createElement("h2");

            heading.textContent = section.title;

            const message =
                document.createElement("p");

            message.className = "section-placeholder";

            message.textContent =
                "Este apartado está en desarrollo.";

            sectionContent.append(heading, message);

        } catch (error) {

            const message =
                document.createElement("p");

            message.className = "status-error";

            message.textContent =
                "No se ha podido cargar este apartado.";

            sectionContent.replaceChildren(message);

        }

    }

    createAdminNavigation(
        navigation,
        showSection
    );

}

// ==========================================
// DESMONTAR PANEL DE ADMINISTRACION
// ==========================================

export function unmountAdminPanel() {

    if (currentPanel) {

        currentPanel.remove();

        currentPanel = null;

    }

}
