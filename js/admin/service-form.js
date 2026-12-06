import {
    setUnsavedChanges,
    setOperationInProgress,
    confirmNavigation
} from "../navigation-state.js";

import { createService } from "./services.js";

// ==========================================
// SERVICIOS - Formulario de nuevo servicio
// ==========================================

export function renderServiceForm(
    container,
    onCreated,
    onCancel
) {

    const section = document.createElement("section");

    section.className = "service-form-section";

    const heading = document.createElement("h2");

    heading.textContent = "Crear nuevo servicio";

    const description = document.createElement("p");

    description.textContent =
        "El servicio se creará como borrador. " +
        "Podrás configurarlo antes de activarlo.";

    const form = document.createElement("form");

    form.className = "service-form";

    const label = document.createElement("label");

    label.htmlFor = "new-service-name";

    label.textContent = "Nombre del servicio";

    const input = document.createElement("input");

    input.id = "new-service-name";

    input.type = "text";

    input.required = true;

    input.maxLength = 100;

    input.autocomplete = "off";

    input.placeholder = "Introduce el nombre del servicio";

    const information = document.createElement("small");

    information.textContent =
        "Máximo 100 caracteres.";

    const message = document.createElement("p");

    message.className = "service-form-message";

    message.setAttribute("role", "status");

    message.setAttribute("aria-live", "polite");

    const actions = document.createElement("div");

    actions.className = "service-form-actions";

    const submit = document.createElement("button");

    submit.type = "submit";

    submit.textContent = "Crear servicio";

    const cancel = document.createElement("button");

    cancel.type = "button";

    cancel.className = "secondary-button";

    cancel.textContent = "Cancelar";

    let saving = false;

    input.addEventListener("input", () => {

        setUnsavedChanges(input.value.trim() !== "");

    });
    
    cancel.addEventListener("click", () => {

        if (saving || !confirmNavigation()) return;

        if (typeof onCancel === "function") {

            onCancel();

        }

    });

    form.addEventListener("submit", async event => {

        event.preventDefault();

        if (saving) return;

        const name = input.value.trim();

        message.textContent = "";

        if (!name) {

            message.className = "status-error";

            message.textContent =
                "Introduce el nombre del servicio.";

            input.focus();

            return;

        }

        saving = true;

        setOperationInProgress(true);

        submit.disabled = true;

        cancel.disabled = true;

        input.disabled = true;

        submit.textContent = "Creando servicio...";

        let serviceId;

        try {

            serviceId = await createService(name);

        } catch (error) {

            message.className = "status-error";

            if (
                error.message ===
                "Ya existe un servicio con ese nombre"
            ) {

                message.textContent =
                    "Ya existe un servicio con ese nombre.";

            } else if (error.code === "42501") {

                message.textContent =
                    "No tienes permisos para crear servicios.";

            } else {

                message.textContent =
                    "No se ha podido confirmar la creación. " +
                    "Comprueba el listado antes de reintentar.";

            }

            saving = false;

            setOperationInProgress(false);
            
            submit.disabled = false;

            cancel.disabled = false;

            input.disabled = false;

            submit.textContent = "Crear servicio";

            return;

        }

        message.className = "status-success";

        message.textContent =
            "Servicio creado correctamente.";

        submit.textContent = "Servicio creado";

        setUnsavedChanges(false);
        setOperationInProgress(false);
        
        cancel.disabled = false;

        saving = false;

        if (typeof onCreated === "function") {

            try {

                await onCreated(serviceId);

            } catch (error) {

                message.textContent =
                    "Servicio creado correctamente. " +
                    "Vuelve al listado para consultarlo.";

            }

        }

    });

    actions.append(submit, cancel);

    form.append(
        label,
        input,
        information,
        message,
        actions
    );

    section.append(
        heading,
        description,
        form
    );

    container.replaceChildren(section);

}
