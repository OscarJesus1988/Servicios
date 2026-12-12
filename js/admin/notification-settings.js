import { supabase } from "../supabase.js";


export const NOTIFICATION_GROUPS = [

    {
        title: "Avisos de nombramientos",

        fields: [

            ["new_appointment_enabled",
                "Nuevos nombramientos", "boolean"],

            ["appointment_modified_enabled",
                "Modificaciones de nombramientos", "boolean"],

            ["appointment_cancelled_enabled",
                "Cancelaciones de nombramientos", "boolean"]

        ]
    },

    {
        title: "Avisos de solicitudes",

        fields: [

            ["deduction_requested_enabled",
                "Solicitudes de deducción", "boolean"],

            ["deduction_resolved_enabled",
                "Resoluciones de deducción", "boolean"],

            ["exchange_requested_enabled",
                "Solicitudes de intercambio", "boolean"],

            ["exchange_resolved_enabled",
                "Resoluciones de intercambio", "boolean"]

        ]
    },

    {
        title: "Avisos al administrador",

        fields: [

            ["proposal_generated_enabled",
                "Propuestas automáticas generadas", "boolean"],

            ["rule_violation_enabled",
                "Incumplimientos de normas", "boolean"]

        ]
    },

    {
        title: "Recordatorios de confirmación",

        description:
            "Se repetirán hasta que el trabajador confirme su nombramiento.",

        fields: [

            ["confirmation_reminders_enabled",
                "Activar recordatorios", "boolean"],

            ["confirmation_interval_hours",
                "Intervalo entre recordatorios (horas)", "number"]

        ]
    },

    {
        title: "Recordatorios de inicio del servicio",

        fields: [

            ["before_service_reminders_enabled",
                "Activar recordatorios", "boolean"],

            ["before_service_hours",
                "Antelación del recordatorio (horas)", "number"]

        ]
    },

    {
        title: "Destinatarios de los recordatorios",

        fields: [

            ["holder_reminders_enabled",
                "Titular", "boolean"],

            ["backup_reminders_enabled",
                "Imaginaria", "boolean"]

        ]
    }

];


export const NOTIFICATION_FIELDS =
    NOTIFICATION_GROUPS.flatMap(
        group => group.fields
    );


export const DEFAULT_NOTIFICATION_SETTINGS =
    Object.freeze({

        new_appointment_enabled: true,

        appointment_modified_enabled: true,

        appointment_cancelled_enabled: true,

        deduction_requested_enabled: true,

        deduction_resolved_enabled: true,

        exchange_requested_enabled: true,

        exchange_resolved_enabled: true,

        proposal_generated_enabled: true,

        rule_violation_enabled: true,

        confirmation_reminders_enabled: true,

        confirmation_interval_hours: 24,

        before_service_reminders_enabled: true,

        before_service_hours: 24,

        holder_reminders_enabled: true,

        backup_reminders_enabled: true

    });


export function extractNotificationSettings(data) {

    return Object.fromEntries(

        NOTIFICATION_FIELDS.map(

            ([key]) => [key, data[key]]

        )

    );

}


export function validateNotificationSettings(settings) {

    if (!settings || typeof settings !== "object") {

        return "Configuración incorrecta.";

    }


    for (const [key, label, type] of NOTIFICATION_FIELDS) {

        const value = settings[key];


        if (
            type === "boolean"
            && typeof value !== "boolean"
        ) {

            return `Valor incorrecto: ${label}.`;

        }


        if (
            type === "number"
            && (
                !Number.isInteger(value)
                || value < 1
                || value > 8760
            )
        ) {

            return `${label}: introduce un número entero entre 1 y 8760.`;

        }

    }


    if (

        (
            settings.confirmation_reminders_enabled
            || settings.before_service_reminders_enabled
        )

        && !settings.holder_reminders_enabled

        && !settings.backup_reminders_enabled

    ) {

        return "Selecciona al menos un destinatario de los recordatorios.";

    }


    return null;

}


function validateServiceId(serviceId) {

    const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;


    if (!uuidPattern.test(serviceId)) {

        throw new Error(
            "Identificador de servicio incorrecto."
        );

    }

}


function validateResponse(data, serviceId) {

    if (

        !data

        || data.service_id !== serviceId

        || typeof data.configured !== "boolean"

    ) {

        throw new Error(
            "Respuesta de configuración incorrecta."
        );

    }


    if (

        data.configured

        && (
            typeof data.updated_at !== "string"
            || !Number.isFinite(
                Date.parse(data.updated_at)
            )
        )

    ) {

        throw new Error(
            "Fecha de actualización incorrecta."
        );

    }


    if (
        !data.configured
        && data.updated_at !== null
    ) {

        throw new Error(
            "Estado de configuración incorrecto."
        );

    }


    const validationError =
        validateNotificationSettings(
            extractNotificationSettings(data)
        );


    if (validationError) {

        throw new Error(validationError);

    }


    return data;

}


export async function getNotificationSettings(serviceId) {

    validateServiceId(serviceId);


    const { data, error } = await supabase.rpc(

        "get_notification_settings",

        {
            target_service_id: serviceId
        }

    );


    if (error) {

        throw error;

    }


    return validateResponse(data, serviceId);

}


export async function saveNotificationSettings(

    serviceId,

    settings,

    expectedUpdatedAt,

    confirmedChanges

) {

    validateServiceId(serviceId);


    const validationError =
        validateNotificationSettings(settings);


    if (validationError) {

        throw new Error(validationError);

    }


    if (typeof confirmedChanges !== "boolean") {

        throw new Error(
            "Confirmación de cambios incorrecta."
        );

    }


    const { data, error } = await supabase.rpc(

        "save_notification_settings",

        {

            target_service_id: serviceId,

            supplied_settings:
                extractNotificationSettings(settings),

            expected_updated_at: expectedUpdatedAt,

            confirmed_changes: confirmedChanges

        }

    );


    if (error) {

        throw error;

    }


    validateResponse(data, serviceId);


    if (

        !data.configured

        || typeof data.changed !== "boolean"

    ) {

        throw new Error(
            "No se ha podido verificar el guardado."
        );

    }


    return data;

}


export function getNotificationSettingsErrorMessage(error) {

    if (error?.code === "42501") {

        return "No tienes permisos para modificar esta configuración.";

    }


    if (error?.code === "40001") {

        return "La configuración ha cambiado. Pulsa Actualizar antes de guardar.";

    }


    if (
        error?.code === "22023"
        || error instanceof Error
    ) {

        return error.message;

    }


    return "No se ha podido completar la operación. Comprueba la conexión e inténtalo de nuevo.";

}
