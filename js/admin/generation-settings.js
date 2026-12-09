import { supabase } from "../supabase.js";


export const GENERATION_WEEKDAYS = [
    [1, "Lunes"],
    [2, "Martes"],
    [3, "Miércoles"],
    [4, "Jueves"],
    [5, "Viernes"],
    [6, "Sábado"],
    [7, "Domingo"]
];


function validateServiceId(serviceId) {

    const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (
        typeof serviceId !== "string" ||
        !uuidPattern.test(serviceId)
    ) {
        throw new Error(
            "Identificador de servicio incorrecto."
        );
    }

}


export function validateGenerationSettings(settings) {

    if (
        typeof settings.automatic_generation_enabled
        !== "boolean"
    ) {
        throw new Error(
            "Configuración automática incorrecta."
        );
    }


    const days = settings.generation_weekdays;

    if (
        !Array.isArray(days) ||
        days.length < 1 ||
        days.length > 7 ||
        new Set(days).size !== days.length ||
        days.some(day =>
            !Number.isInteger(day) ||
            day < 1 ||
            day > 7
        )
    ) {
        throw new Error(
            "Selecciona al menos un día de generación válido."
        );
    }


    if (
        typeof settings.generation_time !== "string" ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(
            settings.generation_time
        )
    ) {
        throw new Error(
            "Introduce una hora válida."
        );
    }


    if (
        !Number.isInteger(settings.forecast_weeks) ||
        settings.forecast_weeks < 1 ||
        settings.forecast_weeks > 52
    ) {
        throw new Error(
            "La previsión debe estar entre 1 y 52 semanas."
        );
    }

}


function validateResponse(data, serviceId) {

    if (
        !data ||
        typeof data !== "object" ||
        data.service_id !== serviceId ||
        typeof data.configured !== "boolean" ||
        typeof data.timezone !== "string"
    ) {
        throw new Error(
            "Respuesta de configuración incorrecta."
        );
    }


    if (
        data.configured &&
        (
            typeof data.updated_at !== "string" ||
            !Number.isFinite(
                Date.parse(data.updated_at)
            )
        )
    ) {
        throw new Error(
            "Fecha de actualización incorrecta."
        );
    }


    if (
        !data.configured &&
        data.updated_at !== null
    ) {
        throw new Error(
            "Estado de configuración incorrecto."
        );
    }


    validateGenerationSettings(data);

    return data;

}


export async function getGenerationSettings(
    serviceId
) {

    validateServiceId(serviceId);


    const { data, error } = await supabase.rpc(
        "get_generation_settings",
        {
            target_service_id: serviceId
        }
    );


    if (error) {
        throw error;
    }


    return validateResponse(data, serviceId);

}


export async function saveGenerationSettings(
    serviceId,
    settings,
    expectedUpdatedAt,
    modificationReason
) {

    validateServiceId(serviceId);

    validateGenerationSettings(settings);


    const reason =
        String(modificationReason ?? "").trim();


    if (reason.length > 1000) {

        throw new Error(
            "El motivo no puede superar 1000 caracteres."
        );

    }


    const { data, error } = await supabase.rpc(

        "save_generation_settings",

        {

            target_service_id: serviceId,

            automatic_enabled:
                settings.automatic_generation_enabled,

            selected_weekdays:
                [...settings.generation_weekdays]
                    .sort((a, b) => a - b),

            selected_time:
                settings.generation_time,

            selected_forecast_weeks:
                settings.forecast_weeks,

            expected_updated_at:
                expectedUpdatedAt,

            modification_reason:
                reason

        }

    );


    if (error) {
        throw error;
    }


    validateResponse(data, serviceId);


    if (
        !data.configured ||
        typeof data.changed !== "boolean"
    ) {

        throw new Error(
            "No se ha podido verificar el guardado."
        );

    }


    return data;

}


export function getGenerationSettingsErrorMessage(
    error
) {

    if (error?.code === "42501") {

        return "No tienes permisos para realizar esta operación.";

    }


    if (error?.code === "40001") {

        return "La configuración ha cambiado en otra sesión. Actualiza antes de guardar.";

    }


    if (
        error?.code === "22023" ||
        error instanceof Error
    ) {

        return error.message;

    }


    return "No se ha podido completar la operación. Comprueba la conexión e inténtalo de nuevo.";

}
