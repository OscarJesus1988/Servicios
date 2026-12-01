import {
    renderServiceDetails
} from "./service-details.js";

// ==========================================
// SERVICIOS - Asistente de configuracion
// ==========================================

export const WIZARD_STEPS = Object.freeze([

    { id: "details", title: "Datos generales" },
    { id: "types", title: "Tipos de servicio" },
    { id: "rules", title: "Normas de nombramiento" },
    { id: "generation", title: "Generación automática" },
    { id: "notifications", title: "Notificaciones" },
    { id: "personnel", title: "Personal" },
    { id: "initialization", title: "Inicialización" },
    { id: "activation", title: "Validación y activación" }

]);

// ==========================================
// MOSTRAR ASISTENTE
// ==========================================

export function renderServiceWizard(
    container,
    serviceId,
    onExit
) {

    let currentStep = 0;

    const wizard = document.createElement("section");

    wizard.className = "service-wizard";

    const header = document.createElement("div");

    header.className = "wizard-header";

    const heading = document.createElement("h2");

    heading.textContent = "Configuración del servicio";

    const exitButton = document.createElement("button");

    exitButton.type = "button";

    exitButton.className = "secondary-button";

    exitButton.textContent = "Salir de la configuración";

    header.append(heading, exitButton);

    const progressText = document.createElement("p");

    progressText.className = "wizard-progress-text";

    const progress = document.createElement("div");

    progress.className = "wizard-progress";

    progress.setAttribute("role", "progressbar");

    progress.setAttribute("aria-label", "Etapa de configuración");

    progress.setAttribute("aria-valuemin", "1");

    progress.setAttribute(
        "aria-valuemax",
        String(WIZARD_STEPS.length)
    );

    const steps = document.createElement("div");

    steps.className = "wizard-steps";

    const content = document.createElement("div");

    content.className = "wizard-content";

    // SALIR DEL ASISTENTE

    function exitWizard() {

        if (typeof onExit === "function") {

            onExit();

        }

    }

    exitButton.addEventListener("click", () => {

        const confirmed = window.confirm(
            "¿Quieres salir de la configuración? " +
            "Los cambios guardados se conservarán. " +
            "Los cambios sin guardar podrían perderse."
        );

        if (confirmed) {

            exitWizard();

        }

    });

    // ACTUALIZAR INDICADORES

    function updateProgress() {

        progressText.textContent =
            "Paso " + (currentStep + 1) +
            " de " + WIZARD_STEPS.length;

        progress.setAttribute(
            "aria-valuenow",
            String(currentStep + 1)
        );

        progress.replaceChildren();

        steps.replaceChildren();

        WIZARD_STEPS.forEach((step, index) => {

            const segment = document.createElement("span");

            segment.className = "wizard-progress-segment";

            if (index === currentStep) {

                segment.classList.add("current");

            }

            progress.appendChild(segment);

            const stepLabel = document.createElement("div");

            stepLabel.className = "wizard-step";

            if (index === currentStep) {

                stepLabel.classList.add("current");

                stepLabel.setAttribute(
                    "aria-current",
                    "step"
                );

            }

            const number = document.createElement("span");

            number.className = "wizard-step-number";

            number.textContent = String(index + 1);

            const title = document.createElement("span");

            title.textContent = step.title;

            stepLabel.append(number, title);

            steps.appendChild(stepLabel);

        });

    }

    // MOSTRAR ETAPA

    async function showStep(index) {

        if (index < 0 || index >= WIZARD_STEPS.length) {

            return;

        }

        if (!wizard.isConnected) return;

        currentStep = index;

        updateProgress();

        const stepContent = document.createElement("div");

        content.replaceChildren(stepContent);

        try {

            // PASO 1: DATOS GENERALES

            if (WIZARD_STEPS[index].id === "details") {

                await renderServiceDetails(

                    stepContent,

                    serviceId,

                    () => {

                        if (stepContent.isConnected) {

                            return showStep(1);

                        }

                    },

                    () => {

                        exitWizard();

                    }

                );

                return;

            }

            // ETAPAS PENDIENTES DE DESARROLLO

            const section = document.createElement("section");

            section.className = "service-form-section";

            const title = document.createElement("h2");

            title.textContent = WIZARD_STEPS[index].title;

            const message = document.createElement("p");

            message.className = "section-placeholder";

            message.textContent =
                "Este apartado está en desarrollo.";

            const actions = document.createElement("div");

            actions.className = "service-form-actions";

            const back = document.createElement("button");

            back.type = "button";

            back.className = "secondary-button";

            back.textContent = "Paso anterior";

            back.addEventListener("click", () => {

                showStep(index - 1);

            });

            const next = document.createElement("button");

            next.type = "button";

            next.textContent = "Guardar y continuar";

            next.disabled = true;

            actions.append(back, next);

            section.append(title, message, actions);

            stepContent.appendChild(section);

        } catch (error) {

            const message = document.createElement("p");

            message.className = "status-error";

            message.textContent =
                "No se ha podido cargar esta etapa.";

            stepContent.replaceChildren(message);

        }

    }

    wizard.append(

        header,
        progressText,
        progress,
        steps,
        content

    );

    container.replaceChildren(wizard);

    showStep(0);

}
