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

import {
    renderManagement
} from "./management.js";

import {
    renderServiceSchedule
} from "./service-schedule.js";

import {
    getNavigationState,
    updateNavigationState,
    clearNavigationProtection
} from "../navigation-state.js";


// ==========================================
// SERVICIOS - Panel principal del administrador
// ==========================================

let currentPanel = null;


export function mountAdminPanel(container) {

    unmountAdminPanel();

    const initialState = getNavigationState();

    let restoring = true;

    const layout = document.createElement("div");

    layout.className = "admin-layout";

    const navigation = document.createElement("nav");

    navigation.className = "admin-navigation";

    const content = document.createElement("section");

    content.className = "admin-content";

    layout.append(navigation, content);

    container.replaceChildren(layout);

    currentPanel = layout;

    let navigationController = null;

    let managementInitialView = "list";


    // ======================================
    // CAMBIAR DE APARTADO
    // ======================================

    async function showSection(sectionId) {

        const section = ADMIN_SECTIONS.find(
            item => item.id === sectionId
        );

        if (!section) return;

        const restoreCurrentSection = restoring;

        restoring = false;

        if (!restoreCurrentSection) {

            updateNavigationState({

                section: sectionId,

                managementView: "list",

                serviceId: null,

                wizardStep: 0

            });

        }

        const sectionContent =
            document.createElement("div");

        sectionContent.className =
            "admin-section-content";

        content.replaceChildren(sectionContent);

        try {

            if (sectionId === "dashboard") {

                await renderDashboard(sectionContent);

                if (!sectionContent.isConnected) return;

                renderQuickActions(sectionContent, {

                    "create-service": () => {

                        managementInitialView = "create";

                        navigationController.selectSection(
                            "management"
                        );

                    }

                });

                await renderAlerts(sectionContent);

                return;

            }


if (sectionId === "schedule") {

    await renderServiceSchedule(sectionContent);

    return;

}

if (sectionId === "management") {

                const state = restoreCurrentSection

                    ? initialState

                    : {

                        managementView:
                            managementInitialView,

                        serviceId: null,

                        wizardStep: 0

                    };

                managementInitialView = "list";

                renderManagement(

                    sectionContent,

                    state.managementView,

                    state.serviceId,

                    state.wizardStep

                );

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

            if (!sectionContent.isConnected) return;

            const message =
                document.createElement("p");

            message.className = "status-error";

            message.textContent =
                "No se ha podido cargar este apartado.";

            sectionContent.replaceChildren(message);

        }

    }


    navigationController = createAdminNavigation(

        navigation,

        showSection,

        initialState.section

    );

}


// ==========================================
// DESMONTAR PANEL DE ADMINISTRACION
// ==========================================

export function unmountAdminPanel() {

    clearNavigationProtection();

    if (currentPanel) {

        currentPanel.remove();

        currentPanel = null;

    }

}
