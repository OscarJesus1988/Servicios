import {
    updateNavigationState,
    clearNavigationProtection,
    confirmNavigation
} from "../navigation-state.js";

import { renderServiceDetails }
    from "./service-details.js";

import { renderServiceTypesList }
    from "./service-types-list.js";

import { renderServiceTypeForm }
    from "./service-type-form.js";

import { renderServiceRulesForm }
    from "./service-rules-form.js";

import { renderGenerationSettingsForm }
    from "./generation-settings-form.js";

import { renderNotificationSettingsForm }
    from "./notification-settings-form.js";

import { renderPersonnelForm }
    from "./personnel-form.js";

import { renderInitializationForm }
    from "./initialization-form.js";

import { renderServiceActivationForm }
    from "./service-activation-form.js";

// Pasos del asistente

export const WIZARD_STEPS = Object.freeze([

    {
        id: "details",
        title: "Datos generales"
    },

    {
        id: "types",
        title: "Tipos de servicio"
    },

    {
        id: "rules",
        title: "Normas de nombramiento"
    },

    {
        id: "generation",
        title: "Generación automática"
    },

    {
        id: "notifications",
        title: "Notificaciones"
    },

    {
        id: "personnel",
        title: "Personal"
    },

    {
        id: "initialization",
        title: "Inicialización"
    },

    {
        id: "activation",
        title: "Validación y activación"
    }

]);


// Asistente de configuracion

export function renderServiceWizard(

    container,
    serviceId,
    onExit,
    initialStep = 0

) {

    let currentStep = 0;


    // Contenedor principal

    const wizard =
        document.createElement("section");

    wizard.className = "service-wizard";


    // Cabecera

    const header =
        document.createElement("div");

    header.className = "wizard-header";


    const heading =
        document.createElement("h2");

    heading.textContent =
        "Configuración del servicio";


    const exitButton =
        document.createElement("button");

    exitButton.type = "button";

    exitButton.className =
        "secondary-button";

    exitButton.textContent =
        "Salir del asistente";


    function exitWizard() {

        if (!confirmNavigation()) return;

        clearNavigationProtection();

        onExit();

    }


    exitButton.addEventListener(
        "click",
        exitWizard
    );

    header.append(
        heading,
        exitButton
    );


    // Indicador de progreso

    const progressText =
        document.createElement("p");

    progressText.className =
        "wizard-progress-text";


    const progress =
        document.createElement("div");

    progress.className =
        "wizard-progress";

    progress.setAttribute(
        "role",
        "progressbar"
    );

    progress.setAttribute(
        "aria-label",
        "Paso de configuración"
    );

    progress.setAttribute(
        "aria-valuemin",
        "1"
    );

    progress.setAttribute(
        "aria-valuemax",
        String(WIZARD_STEPS.length)
    );


    // Listado de pasos

    const steps =
        document.createElement("div");

    steps.className = "wizard-steps";


    // Contenido del paso actual

    const content =
        document.createElement("div");

    content.className = "wizard-content";


    // Actualizar indicador de progreso

    function updateProgress() {

        progressText.textContent =

            `Paso ${currentStep + 1} de ` +

            `${WIZARD_STEPS.length}: ` +

            WIZARD_STEPS[currentStep].title;


        progress.setAttribute(

            "aria-valuenow",

            String(currentStep + 1)

        );


        progress.replaceChildren();

        steps.replaceChildren();


        WIZARD_STEPS.forEach((step, index) => {

            const segment =
                document.createElement("div");

            segment.className =

                index === currentStep

                    ? "wizard-progress-segment current"

                    : "wizard-progress-segment";


            progress.appendChild(segment);


            const stepItem =
    document.createElement("button");

stepItem.type = "button";

stepItem.className =
    index === currentStep
        ? "wizard-step current"
        : "wizard-step";

stepItem.addEventListener("click", () => {

    if (index === currentStep) {

        return;

    }

    if (!confirmNavigation()) {

        return;

    }

    void showStep(index);

});


            if (index === currentStep) {

                stepItem.setAttribute(
                    "aria-current",
                    "step"
                );

            }


            const number =
                document.createElement("span");

            number.className =
                "wizard-step-number";

            number.textContent =
                String(index + 1);


            const title =
                document.createElement("span");

            title.textContent = step.title;


            stepItem.append(
                number,
                title
            );

            steps.appendChild(stepItem);

        });

    }


    // Gestion de tipos de servicio

    function showServiceTypes(stepContent) {

        if (!stepContent.isConnected) return;


        function showList() {

            if (!stepContent.isConnected) return;

            renderServiceTypesList(

                stepContent,

                serviceId,

                // Crear nuevo tipo

                () => showForm(null),

                // Configurar tipo existente

                type => showForm(type),

                // Volver a datos generales

                () => showStep(0),

                // Continuar a normas

                () => showStep(2)

            );

        }


        function showForm(existingType) {

            if (!stepContent.isConnected) return;

            renderServiceTypeForm(

                stepContent,

                serviceId,

                existingType,

                // Volver al listado tras guardar

                () => showList(),

                // Volver al listado al cancelar

                () => showList()

            );

        }


        showList();

    }


    // Gestion de normas de nombramiento

    function showServiceRules(stepContent) {

        if (!stepContent.isConnected) return;

        renderServiceRulesForm(

            stepContent,

            serviceId,

            // Volver a tipos de servicio

            () => {

                if (stepContent.isConnected) {

                    return showStep(1);

                }

            },

            // Continuar a generacion automatica

            () => {

                if (stepContent.isConnected) {

                    return showStep(3);

                }

            }

        );

    }


    // Mostrar paso seleccionado

    async function showStep(index) {

        if (

            index < 0 ||

            index >= WIZARD_STEPS.length ||

            !wizard.isConnected

        ) {

            return;

        }


        currentStep = index;

        clearNavigationProtection();

        updateNavigationState({

            section: "management",

            managementView: "configuration",

            serviceId,

            wizardStep: index

        });
        
        updateProgress();


        const stepContent =
            document.createElement("div");

        content.replaceChildren(stepContent);


        try {

            // PASO 1: Datos generales

            if (index === 0) {

                await renderServiceDetails(

                    stepContent,

                    serviceId,

                    () => {

                        if (stepContent.isConnected) {

                            return showStep(1);

                        }

                    },

                    () => exitWizard()

                );

                return;

            }


            // PASO 2: Tipos de servicio

            if (index === 1) {

                showServiceTypes(stepContent);

                return;

            }


                       // PASO 3: Normas de nombramiento

            if (index === 2) {

                showServiceRules(stepContent);

                return;

            }


            // PASO 4: Generacion automatica

            if (index === 3) {

                renderGenerationSettingsForm(

                    stepContent,

                    serviceId,

                    // Volver a normas de nombramiento

                    () => {

                        if (stepContent.isConnected) {

                            return showStep(2);

                        }

                    },

                    // Continuar a notificaciones

                    () => {

                        if (stepContent.isConnected) {

                            return showStep(4);

                        }

                    }

                );

                return;

            }


            // PASO 5: Notificaciones

if (index === 4) {

    renderNotificationSettingsForm(

        stepContent,

        serviceId,

        () => {

            if (stepContent.isConnected) {

                return showStep(3);

            }

        },

        () => {

            if (stepContent.isConnected) {

                return showStep(5);

            }

        }

    );

    return;

}


// PASO 6: Personal

if (index === 5) {

    renderPersonnelForm(

        stepContent,

        serviceId,

        () => {

            if (stepContent.isConnected) {

                return showStep(4);

            }

        },

        () => {

            if (stepContent.isConnected) {

                return showStep(6);

            }

        }

    );

    return;

}


if (index === 6) {

    renderInitializationForm(

        stepContent,

        serviceId,

        () => {

            if (stepContent.isConnected) {

                return showStep(5);

            }

        },

        () => {

            if (stepContent.isConnected) {

                return showStep(7);

            }

        }

    );

    return;

}


if (index === 7) {

    renderServiceActivationForm(

        stepContent,

        serviceId,

        () => {

            if (stepContent.isConnected) {

                return showStep(6);

            }

        }

    );

    return;

}

// Pasos pendientes de desarrollo

            const section =
                document.createElement("section");

            section.className =
                "service-form-section";


            const title =
                document.createElement("h2");

            title.textContent =
                WIZARD_STEPS[index].title;


            const message =
                document.createElement("p");

            message.className =
                "section-placeholder";

            message.textContent =
                "Este apartado está en desarrollo.";


            const actions =
                document.createElement("div");

            actions.className =
                "service-form-actions";


            const backButton =
                document.createElement("button");

            backButton.type = "button";

            backButton.className =
                "secondary-button";

            backButton.textContent =
                "Paso anterior";


            backButton.addEventListener(

                "click",

                () => showStep(index - 1)

            );


            const nextButton =
                document.createElement("button");

            nextButton.type = "button";

            nextButton.textContent =
                "Continuar";

            nextButton.disabled = true;


            actions.append(
                backButton,
                nextButton
            );


            section.append(
                title,
                message,
                actions
            );


            stepContent.appendChild(section);


        } catch (error) {

            if (!stepContent.isConnected) return;


            const message =
                document.createElement("p");

            message.className =
                "status-error";

            message.textContent =

                "No se ha podido cargar este paso " +

                "de la configuración.";


            stepContent.replaceChildren(message);

        }

    }


    // Montar asistente

    wizard.append(

        header,

        progressText,

        progress,

        steps,

        content

    );


    container.replaceChildren(wizard);


        const validInitialStep =

        Number.isInteger(initialStep) &&

        initialStep >= 0 &&

        initialStep < WIZARD_STEPS.length

            ? initialStep

            : 0;

    showStep(validInitialStep);

}
