import {
    renderServicesList
} from "./services.js";

import {
    renderServiceForm
} from "./service-form.js";

import {
    renderServiceWizard
} from "./service-wizard.js";

// ==========================================
// SERVICIOS - Apartado de gestion
// ==========================================

export function renderManagement(
    container,
    initialView = "list"
) {

    // ======================================
    // MOSTRAR LISTADO DE SERVICIOS
    // ======================================

    async function showServices(messageText = "") {

        if (!container.isConnected) return;

        const section = document.createElement("section");

        const toolbar = document.createElement("div");

        toolbar.className = "services-toolbar";

        const heading = document.createElement("h2");

        heading.textContent = "Gestión de servicios";

        const createButton = document.createElement("button");

        createButton.type = "button";

        createButton.textContent = "+ Nuevo servicio";

        createButton.addEventListener("click", () => {

            showCreateForm();

        });

        toolbar.append(heading, createButton);

        section.appendChild(toolbar);

        if (messageText) {

            const message = document.createElement("p");

            message.className = "status-success";

            message.setAttribute("role", "status");

            message.textContent = messageText;

            section.appendChild(message);

        }

        const listContainer = document.createElement("div");

        section.appendChild(listContainer);

        container.replaceChildren(section);

        await renderServicesList(

            listContainer,

            serviceId => {

                if (listContainer.isConnected) {

                    showConfiguration(serviceId);

                }

            }

        );

    }

    // ======================================
    // MOSTRAR FORMULARIO DE CREACION
    // ======================================

    function showCreateForm() {

        if (!container.isConnected) return;

        renderServiceForm(

            container,

            async () => {

                await showServices(
                    "Servicio creado correctamente."
                );

            },

            () => {

                showServices();

            }

        );

    }

    // ======================================
    // MOSTRAR ASISTENTE DE CONFIGURACION
    // ======================================

    function showConfiguration(serviceId) {

        if (!container.isConnected) return;

        renderServiceWizard(

            container,

            serviceId,

            () => {

                showServices();

            }

        );

    }

    // ======================================
    // MOSTRAR VISTA INICIAL
    // ======================================

    if (initialView === "create") {

        showCreateForm();

    } else {

        showServices();

    }

}
