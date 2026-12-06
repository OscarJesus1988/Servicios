import {
    setUnsavedChanges,
    setOperationInProgress
} from "../navigation-state.js";

import {

    WEEKDAYS,
    SENIORITY_DIRECTIONS,
    formatServiceTime,
    createServiceType,
    updateServiceType

} from "./service-types.js";


// Crear un campo de formulario

function createField(labelText, control) {

    const field = document.createElement("div");

    field.className = "service-type-field";

    const label = document.createElement("label");

    label.textContent = labelText;
    label.htmlFor = control.id;

    field.append(label, control);

    return field;

}


// Crear selector de dias

function createDaySelect(id, selectedDay) {

    const select = document.createElement("select");

    select.id = id;
    select.required = true;

    Object.entries(WEEKDAYS).forEach(
        ([value, name]) => {

            const option =
                document.createElement("option");

            option.value = value;
            option.textContent = name;

            select.appendChild(option);

        }
    );

    select.value = String(selectedDay);

    return select;

}


// Crear campo horario de 24 horas

function createTimeInput(id, value) {

    const input = document.createElement("input");

    input.id = id;
    input.type = "text";
    input.required = true;

    input.placeholder = "HH:mm";
    input.maxLength = 5;

    input.pattern =
        "([01][0-9]|2[0-3]):[0-5][0-9]";

    input.title =
        "Introduce una hora entre 00:00 y 23:59";

    input.autocomplete = "off";

    input.value = formatServiceTime(value);

    return input;

}


// Interpretar errores

function getErrorMessage(error) {

    const message = error?.message ?? "";

    const knownMessages = [

        "Introduce el nombre",
        "Introduce las horas",
        "Selecciona los días",
        "Selecciona el sentido",
        "El nombre del tipo de servicio",
        "El nombre no puede superar",
        "Ya existe un tipo de servicio",
        "El horario se solapa",
        "El inicio y la finalización",
        "El inicio y la finalizacion",
        "Los dias de la semana",
        "Las horas",
        "El sentido de nombramiento",
        "No se pueden modificar horarios",
        "El servicio debe estar en borrador",
        "El servicio no existe",
        "El tipo de servicio no existe"

    ];

    if (error?.code === "42501") {

        return "No tienes permisos para realizar esta operación.";

    }

    if (

        knownMessages.some(
            item => message.startsWith(item)
        )

    ) {

        return message;

    }

    return (

        "No se ha podido confirmar la operación. " +

        "Vuelve al listado y comprueba si se ha guardado."

    );

}


// Formulario de creacion y modificacion

export function renderServiceTypeForm(

    container,
    serviceId,
    existingType,
    onSaved,
    onCancel

) {

    const editing = Boolean(existingType);

    let saving = false;


    // Contenedor principal

    const section =
        document.createElement("section");

    section.className = "service-form-section";


    const heading =
        document.createElement("h2");

    heading.textContent = editing

        ? "Configurar tipo de servicio"

        : "Nuevo tipo de servicio";


    const description =
        document.createElement("p");

    description.textContent =

        "Define los horarios y el sentido de nombramiento.";


    const form =
        document.createElement("form");

    form.className = "service-form";


    // Nombre

    const nameInput =
        document.createElement("input");

    nameInput.id = "service-type-name";
    nameInput.type = "text";
    nameInput.required = true;
    nameInput.maxLength = 100;

    nameInput.placeholder =
        "Nombre del tipo de servicio";

    nameInput.value =
        existingType?.name ?? "";


    // Inicio del turno

    const startHeading =
        document.createElement("h3");

    startHeading.textContent =
        "Inicio del turno";


    const startDay = createDaySelect(

        "service-type-start-day",

        existingType?.start_weekday ?? 1

    );


    const startTime = createTimeInput(

        "service-type-start-time",

        existingType?.start_time ?? "08:00"

    );


    const startRow =
        document.createElement("div");

    startRow.className = "service-type-form-row";

    startRow.append(

        createField("Día", startDay),

        createField("Hora (24 h)", startTime)

    );


    // Finalizacion del turno

    const endHeading =
        document.createElement("h3");

    endHeading.textContent =
        "Finalización del turno";


    const endDay = createDaySelect(

        "service-type-end-day",

        existingType?.end_weekday ?? 5

    );


    const endTime = createTimeInput(

        "service-type-end-time",

        existingType?.end_time ?? "08:00"

    );


    const endRow =
        document.createElement("div");

    endRow.className = "service-type-form-row";

    endRow.append(

        createField("Día", endDay),

        createField("Hora (24 h)", endTime)

    );


    // Sentido de nombramiento

    const direction =
        document.createElement("select");

    direction.id =
        "service-type-direction";

    direction.required = true;

    Object.entries(
        SENIORITY_DIRECTIONS
    ).forEach(([value, name]) => {

        const option =
            document.createElement("option");

        option.value = value;
        option.textContent = name;

        direction.appendChild(option);

    });

    direction.value =

        existingType?.seniority_direction
        ?? "desc";


    // Composicion obligatoria

    const composition =
        document.createElement("div");

    composition.className =
        "service-type-fixed-composition";


    const compositionTitle =
        document.createElement("strong");

    compositionTitle.textContent =
        "Composición obligatoria";


    const holder =
        document.createElement("p");

    holder.textContent = "1 titular";


    const backup =
        document.createElement("p");

    backup.textContent = "1 imaginaria";


    const compositionHelp =
        document.createElement("small");

    compositionHelp.textContent =

        "Todos los tipos de servicio deben tener " +

        "un titular y una imaginaria. " +

        "Esta configuración no se puede modificar.";


    composition.append(

        compositionTitle,
        holder,
        backup,
        compositionHelp

    );


    // Resumen automatico

    const summary =
        document.createElement("div");

    summary.className =
        "service-type-summary";


    function updateSummary() {

        const name =

            nameInput.value.trim()

            || "Sin nombre";


        const schedule =

            `${WEEKDAYS[startDay.value]} ` +

            `${startTime.value} — ` +

            `${WEEKDAYS[endDay.value]} ` +

            `${endTime.value}`;


        const summaryTitle =
            document.createElement("strong");

        summaryTitle.textContent = name;


        const summarySchedule =
            document.createElement("p");

        summarySchedule.textContent =
            schedule;


        const summaryDirection =
            document.createElement("p");

        summaryDirection.textContent =

            SENIORITY_DIRECTIONS[
                direction.value
            ];


        summary.replaceChildren(

            summaryTitle,
            summarySchedule,
            summaryDirection

        );

    }


    const controls = [

        nameInput,
        startDay,
        startTime,
        endDay,
        endTime,
        direction

    ];


    controls.forEach(control => {

        control.addEventListener(
            "input",
            updateSummary
        );

        control.addEventListener(
            "change",
            updateSummary
        );

    });


    // Obtener configuracion

    function getConfiguration() {

        return {

            name: nameInput.value.trim(),

            start_weekday:
                Number(startDay.value),

            start_time:
                startTime.value.trim(),

            end_weekday:
                Number(endDay.value),

            end_time:
                endTime.value.trim(),

            seniority_direction:
                direction.value

        };

    }


    const initialConfiguration =

        JSON.stringify(getConfiguration());

    function updatePendingChanges() {

        setUnsavedChanges(

            JSON.stringify(getConfiguration()) !==
            initialConfiguration

        );

    }

    controls.forEach(control => {

        control.addEventListener(
            "input",
            updatePendingChanges
        );

        control.addEventListener(
            "change",
            updatePendingChanges
        );

    });
    
    // Mensajes

    const message =
        document.createElement("p");

    message.className =
        "service-form-message";

    message.setAttribute("role", "status");

    message.setAttribute(
        "aria-live",
        "polite"
    );


    function showMessage(
        text,
        isError = false
    ) {

        message.textContent = text;

        message.className = isError

            ? "service-form-message status-error"

            : "service-form-message status-success";

    }


    // Botones

    const actions =
        document.createElement("div");

    actions.className =
        "service-form-actions";


    const cancelButton =
        document.createElement("button");

    cancelButton.type = "button";

    cancelButton.className =
        "secondary-button";

    cancelButton.textContent = "Cancelar";


    const saveButton =
        document.createElement("button");

    saveButton.type = "submit";

    saveButton.textContent = editing

        ? "Guardar cambios"

        : "Crear tipo de servicio";


    actions.append(
        cancelButton,
        saveButton
    );


    // Cancelar sin guardar

    cancelButton.addEventListener(
        "click",
        () => {

            if (saving) return;

            const hasChanges =

                JSON.stringify(
                    getConfiguration()
                ) !== initialConfiguration;


            if (

                hasChanges &&

                !window.confirm(

                    "Hay cambios sin guardar. " +

                    "¿Quieres salir sin guardarlos?"

                )

            ) {

                return;

            }

            setUnsavedChanges(false);
            
            onCancel();

        }
    );


    // Bloquear controles mientras se guarda

    function setSaving(value) {

        saving = value;

        setOperationInProgress(value);

        controls.forEach(control => {

            control.disabled = value;

        });

        cancelButton.disabled = value;

        saveButton.disabled = value;

        saveButton.textContent = value

            ? "Guardando..."

            : editing

                ? "Guardar cambios"

                : "Crear tipo de servicio";

    }


    // Guardar configuracion

    form.addEventListener(
        "submit",
        async event => {

            event.preventDefault();

            if (saving) return;

            if (!form.reportValidity()) return;

            const configuration =
                getConfiguration();

            setSaving(true);

            showMessage("Guardando configuración...");

            let saved = false;

            let typeId;


            try {

                if (editing) {

                    typeId = await updateServiceType(

                        existingType.id,
                        configuration

                    );

                } else {

                    typeId = await createServiceType(

                        serviceId,
                        configuration

                    );

                }

                saved = true;

                setUnsavedChanges(false);
                setOperationInProgress(false);

            } catch (error) {

                if (section.isConnected) {

                    showMessage(
                        getErrorMessage(error),
                        true
                    );

                }

            } finally {

                if (!saved) {

                    setSaving(false);

                }

            }


            if (saved && section.isConnected) {

                showMessage(

                    editing

                        ? "Cambios guardados correctamente."

                        : "Tipo de servicio creado correctamente."

                );

                onSaved(typeId);

            }

        }
    );


    // Montar formulario

    form.append(

        createField(
            "Nombre del tipo de servicio",
            nameInput
        ),

        startHeading,
        startRow,

        endHeading,
        endRow,

        createField(
            "Sentido de nombramiento",
            direction
        ),

        composition,

        summary,

        message,

        actions

    );


    section.append(

        heading,
        description,
        form

    );


    container.replaceChildren(section);

    updateSummary();

}
