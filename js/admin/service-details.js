import {
    setUnsavedChanges,
    setOperationInProgress
} from "../navigation-state.js";

import { supabase } from "../supabase.js";

// ==========================================
// SERVICIOS - Datos generales del servicio
// ==========================================

// CONSULTAR DATOS DEL SERVICIO

export async function getServiceDetails(serviceId) {

    const { data, error } = await supabase
        .from("services")
        .select("id, name, status, timezone, created_at")
        .eq("id", serviceId)
        .single();

    if (error) {

        throw error;

    }

    return data;

}

// MODIFICAR DATOS DEL SERVICIO

export async function updateServiceDetails(
    serviceId,
    name,
    timezone
) {

    const { data, error } = await supabase.rpc(

        "update_service_details",

        {
            target_service_id: serviceId,
            new_service_name: name.trim(),
            new_timezone: timezone
        }

    );

    if (error) {

        throw error;

    }

    if (data !== serviceId) {

        throw new Error(
            "No se ha podido confirmar la modificación."
        );

    }

    return data;

}

// MOSTRAR FORMULARIO DE DATOS GENERALES

export async function renderServiceDetails(
    container,
    serviceId,
    onContinue,
    onBack
) {

    const loading = document.createElement("p");

    loading.textContent = "Cargando datos del servicio...";

    container.replaceChildren(loading);

    let service;

    try {

        service = await getServiceDetails(serviceId);

    } catch (error) {

        const message = document.createElement("p");

        message.className = "status-error";

        message.textContent =
            "No se han podido cargar los datos del servicio.";

        const back = document.createElement("button");

        back.type = "button";

        back.textContent = "Volver";

        back.addEventListener("click", () => {

            if (typeof onBack === "function") {

                onBack();

            }

        });

        container.replaceChildren(message, back);

        return;

    }

    const editable = service.status === "draft";

    const section = document.createElement("section");

    section.className = "service-form-section";

    const heading = document.createElement("h2");

    heading.textContent = "Datos generales";

    const description = document.createElement("p");

    description.textContent =
        "Configura el nombre y la zona horaria del servicio.";

    const status = document.createElement("span");

    status.className =
        "service-status service-status-" + service.status;

    const statusNames = {

        draft: "Borrador",
        active: "Activo",
        archived: "Archivado"

    };

    status.textContent =
        statusNames[service.status] ?? "Desconocido";

    const form = document.createElement("form");

    form.className = "service-form";

    // NOMBRE DEL SERVICIO

    const nameLabel = document.createElement("label");

    nameLabel.htmlFor = "service-details-name";

    nameLabel.textContent = "Nombre del servicio";

    const nameInput = document.createElement("input");

    nameInput.id = "service-details-name";

    nameInput.type = "text";

    nameInput.required = true;

    nameInput.maxLength = 100;

    nameInput.value = service.name;

    nameInput.disabled = !editable;

    // ZONA HORARIA

    const timezoneLabel = document.createElement("label");

    timezoneLabel.htmlFor = "service-details-timezone";

    timezoneLabel.textContent = "Zona horaria";

    const timezoneSelect = document.createElement("select");

    timezoneSelect.id = "service-details-timezone";

    timezoneSelect.required = true;

    timezoneSelect.disabled = !editable;

    const timezones = new Map([

        ["Europe/Madrid", "España peninsular y Baleares"],
        ["Atlantic/Canary", "Islas Canarias"],
        ["Africa/Ceuta", "Ceuta y Melilla"]

    ]);

    if (!timezones.has(service.timezone)) {

        timezones.set(
            service.timezone,
            service.timezone
        );

    }

    timezones.forEach((label, value) => {

        const option = document.createElement("option");

        option.value = value;

        option.textContent = label;

        timezoneSelect.appendChild(option);

    });

    timezoneSelect.value = service.timezone;

    const timezoneHelp = document.createElement("small");

    timezoneHelp.textContent =
        "La zona horaria se utilizará para calcular " +
        "los horarios de los nombramientos.";

    // MENSAJES Y BOTONES

    const message = document.createElement("p");

    message.className = "service-form-message";

    message.setAttribute("role", "status");

    message.setAttribute("aria-live", "polite");

    const actions = document.createElement("div");

    actions.className = "service-form-actions";

    const back = document.createElement("button");

    back.type = "button";

    back.className = "secondary-button";

    back.textContent = "Volver";

    const save = document.createElement("button");

    save.type = "submit";

    save.textContent = "Guardar y continuar";

    save.disabled = !editable;

    let saving = false;

        function updatePendingChanges() {

        setUnsavedChanges(

            editable && (

                nameInput.value.trim() !== service.name ||

                timezoneSelect.value !== service.timezone

            )

        );

    }

    nameInput.addEventListener(
        "input",
        updatePendingChanges
    );

    timezoneSelect.addEventListener(
        "change",
        updatePendingChanges
    );

    back.addEventListener("click", () => {

        if (saving) return;

        if (typeof onBack === "function") {

            onBack();

        }

    });

    form.addEventListener("submit", async event => {

        event.preventDefault();

        if (saving || !editable) return;

        const name = nameInput.value.trim();

        const timezone = timezoneSelect.value;

        if (!name) {

            message.className = "status-error";

            message.textContent =
                "Introduce el nombre del servicio.";

            nameInput.focus();

            return;

        }

        saving = true;

        setOperationInProgress(true);

        save.disabled = true;

        back.disabled = true;

        nameInput.disabled = true;

        timezoneSelect.disabled = true;

        save.textContent = "Guardando...";

        message.textContent = "";

        try {

            await updateServiceDetails(
                serviceId,
                name,
                timezone
            );

            service.name = name;

            service.timezone = timezone;

            setUnsavedChanges(false);

        } catch (error) {

            message.className = "status-error";

            const knownErrors = [

                "Ya existe un servicio con ese nombre",
                "El nombre del servicio es obligatorio",
                "El nombre no puede superar los 100 caracteres",
                "La zona horaria no es valida",
                "Solo se pueden modificar servicios en borrador",
                "No se puede cambiar la zona horaria si existen periodos",
                "No tienes permisos para modificar servicios",
                "El servicio no existe"

            ];

            message.textContent =
                knownErrors.includes(error.message)
                ? error.message
                : "No se ha podido confirmar la modificación. " +
                  "Vuelve a consultar los datos.";

            return;

        } finally {

            saving = false;

            setOperationInProgress(false);

            save.disabled = false;

            back.disabled = false;

            nameInput.disabled = false;

            timezoneSelect.disabled = false;

            save.textContent = "Guardar y continuar";

        }

        message.className = "status-success";

        message.textContent =
            "Datos guardados correctamente.";

        if (typeof onContinue === "function") {

            try {

                await onContinue(serviceId);

            } catch (error) {

                message.textContent =
                    "Datos guardados correctamente. " +
                    "No se ha podido abrir el siguiente apartado.";

            }

        }

    });

    actions.append(back, save);

    form.append(

        nameLabel,
        nameInput,
        timezoneLabel,
        timezoneSelect,
        timezoneHelp,
        message,
        actions

    );

    section.append(

        heading,
        description,
        status,
        form

    );

    if (!editable) {

        const warning = document.createElement("p");

        warning.textContent =
            "Los datos generales solo se pueden modificar " +
            "mientras el servicio esté en borrador.";

        section.appendChild(warning);

    }

    container.replaceChildren(section);

}
