import {
    renderServicesList
} from "./services.js";

import {
    renderServiceForm
} from "./service-form.js";

import {
    renderServiceWizard
} from "./service-wizard.js";

import {
    supabase
} from "../supabase.js";

import {
    updateNavigationState,
    clearNavigationProtection
} from "../navigation-state.js";


// ==========================================
// SERVICIOS - Apartado de gestion
// ==========================================

export function renderManagement(

    container,

    initialView = "list",

    initialServiceId = null,

    initialWizardStep = 0

) {


    // ======================================
    // MOSTRAR LISTADO DE SERVICIOS
    // ======================================

    async function showServices(messageText = "") {

        if (!container.isConnected) return;

        clearNavigationProtection();

        updateNavigationState({

            section: "management",

            managementView: "list",

            serviceId: null,

            wizardStep: 0

        });

        const section =
            document.createElement("section");

        const toolbar =
            document.createElement("div");

        toolbar.className = "services-toolbar";

        const heading =
            document.createElement("h2");

        heading.textContent = "Gestión de servicios";

        const createButton =
            document.createElement("button");

        createButton.type = "button";

        createButton.textContent = "+ Nuevo servicio";

        createButton.addEventListener("click", () => {

            showCreateForm();

        });

        toolbar.append(heading, createButton);

        section.appendChild(toolbar);

        if (messageText) {

            const message =
                document.createElement("p");

            message.className = "status-success";

            message.setAttribute("role", "status");

            message.textContent = messageText;

            section.appendChild(message);

        }

        const listContainer =
            document.createElement("div");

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

        clearNavigationProtection();

        updateNavigationState({

            section: "management",

            managementView: "create",

            serviceId: null,

            wizardStep: 0

        });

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

    function showConfiguration(

        serviceId,

        initialStep = 0

    ) {

        if (!container.isConnected) return;

        clearNavigationProtection();

        updateNavigationState({

            section: "management",

            managementView: "configuration",

            serviceId,

            wizardStep: initialStep

        });

        renderServiceWizard(

            container,

            serviceId,

            () => {

                showServices();

            },

            initialStep

        );

    }


    // ======================================
    // RESTAURAR SERVICIO SELECCIONADO
    // ======================================

    async function restoreConfiguration() {

        const loading =
            document.createElement("p");

        loading.textContent =
            "Recuperando configuración del servicio...";

        container.replaceChildren(loading);

        try {

            const { data, error } = await supabase

                .from("services")

                .select("id, status")

                .eq("id", initialServiceId)

                .maybeSingle();

            if (!loading.isConnected) return;

            if (error) throw error;

            if (!data || data.status !== "draft") {

                await showServices();

                return;

            }

            showConfiguration(

                data.id,

                initialWizardStep

            );

        } catch (error) {

            if (!loading.isConnected) return;

            await showServices();

        }

    }


    // ======================================
    // MOSTRAR VISTA INICIAL
    // ======================================

    if (initialView === "create") {

        showCreateForm();

    } else if (

        initialView === "configuration" &&

        initialServiceId

    ) {

        restoreConfiguration();

    } else {

        showServices();

    }

}
