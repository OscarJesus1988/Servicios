import { supabase } from "../supabase.js";

export const WEEKDAYS = Object.freeze({
    1: "Lunes",
    2: "Martes",
    3: "Miércoles",
    4: "Jueves",
    5: "Viernes",
    6: "Sábado",
    7: "Domingo"
});

export const SENIORITY_DIRECTIONS = Object.freeze({
    asc: "De antiguo a moderno",
    desc: "De moderno a antiguo"
});


// Formato horario de 24 horas

export function formatServiceTime(value) {

    return typeof value === "string"
        ? value.slice(0, 5)
        : "";

}


// Validar la configuración

function validateServiceType(configuration) {

    const name = String(
        configuration.name ?? ""
    ).trim();

    const startWeekday = Number(
        configuration.start_weekday
    );

    const endWeekday = Number(
        configuration.end_weekday
    );

    const startTime = configuration.start_time;
    const endTime = configuration.end_time;

    const direction =
        configuration.seniority_direction;

    const validTime =
        /^([01]\d|2[0-3]):[0-5]\d$/;

    if (!name) {

        throw new Error(
            "Introduce el nombre del tipo de servicio."
        );

    }

    if (name.length > 100) {

        throw new Error(
            "El nombre no puede superar los 100 caracteres."
        );

    }

    if (
        !Number.isInteger(startWeekday) ||
        startWeekday < 1 ||
        startWeekday > 7 ||
        !Number.isInteger(endWeekday) ||
        endWeekday < 1 ||
        endWeekday > 7
    ) {

        throw new Error(
            "Selecciona los días de inicio y finalización."
        );

    }

    if (
        !validTime.test(startTime) ||
        !validTime.test(endTime)
    ) {

        throw new Error(
            "Introduce las horas en formato HH:mm."
        );

    }

    if (
        startWeekday === endWeekday &&
        startTime === endTime
    ) {

        throw new Error(
            "El inicio y la finalización no pueden coincidir."
        );

    }

    if (!["asc", "desc"].includes(direction)) {

        throw new Error(
            "Selecciona el sentido de nombramiento."
        );

    }

    return {

        type_name: name,

        type_start_weekday: startWeekday,

        type_start_time: startTime,

        type_end_weekday: endWeekday,

        type_end_time: endTime,

        type_seniority_direction: direction

    };

}


// Obtener los tipos de un servicio

export async function getServiceTypes(serviceId) {

    const { data, error } = await supabase

        .from("service_types")

        .select(`
            id,
            service_id,
            name,
            code,
            start_weekday,
            start_time,
            end_weekday,
            end_time,
            seniority_direction,
            requires_backup,
            active,
            created_at
        `)

        .eq("service_id", serviceId)

        .order("start_weekday", {
            ascending: true
        })

        .order("start_time", {
            ascending: true
        })

        .order("name", {
            ascending: true
        });

    if (error) {

        throw error;

    }

    return data ?? [];

}


// Crear un tipo de servicio

export async function createServiceType(
    serviceId,
    configuration
) {

    const values =
        validateServiceType(configuration);

    const { data, error } = await supabase.rpc(

        "create_service_type",

        {
            target_service_id: serviceId,
            ...values
        }

    );

    if (error) {

        throw error;

    }

    if (!data) {

        throw new Error(
            "No se ha podido confirmar la creación."
        );

    }

    return data;

}


// Modificar un tipo de servicio

export async function updateServiceType(
    typeId,
    configuration
) {

    const values =
        validateServiceType(configuration);

    const { data, error } = await supabase.rpc(

        "update_service_type",

        {
            target_type_id: typeId,
            ...values
        }

    );

    if (error) {

        throw error;

    }

    if (data !== typeId) {

        throw new Error(
            "No se ha podido confirmar la modificación."
        );

    }

    return data;

}


// Habilitar o deshabilitar un tipo

export async function setServiceTypeActive(
    typeId,
    active
) {

    if (typeof active !== "boolean") {

        throw new Error(
            "El estado seleccionado no es válido."
        );

    }

    const { data, error } = await supabase.rpc(

        "set_service_type_active",

        {
            target_type_id: typeId,
            new_active: active
        }

    );

    if (error) {

        throw error;

    }

    if (data !== typeId) {

        throw new Error(
            "No se ha podido confirmar el cambio de estado."
        );

    }

    return data;

}


// Cargar los tipos predeterminados

export async function loadDefaultServiceTypes(
    serviceId
) {

    const { data, error } = await supabase.rpc(

        "load_default_service_types",

        {
            target_service_id: serviceId
        }

    );

    if (error) {

        throw error;

    }

    if (
        !data ||
        !Number.isInteger(data.created_count) ||
        !Number.isInteger(data.skipped_count)
    ) {

        throw new Error(
            "No se ha podido confirmar la carga."
        );

    }

    return data;

}

export async function deleteServiceType(typeId) {
    const { data, error } = await supabase.rpc(
        "delete_service_type",
        {
            target_type_id: typeId
        }
    );

    if (error) {
        throw error;
    }

    if (data !== typeId) {
        throw new Error(
            "No se ha podido confirmar la eliminación."
        );
    }

    return data;
}
