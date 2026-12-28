import { supabase } from "../supabase.js";

import {
    prepareIndividualCounter
} from "./initialization-individual.js";


// =====================================================
// CONSTANTES
// =====================================================

export const INITIAL_COUNTER_FIELDS = [

    ["completed_services", "Realizados"],

    ["recognized_services", "Reconocidos"],

    ["pending_recoveries", "Pendientes de recuperar"]

];

export const INITIAL_PERSONNEL_GROUPS = [

    ["ordinary", "Ordinarios"],

    ["extraordinary", "Extraordinarios"]

];


// =====================================================
// COMUNICACION CON SUPABASE
// =====================================================

async function executeRpc(name, parameters) {

    const { data, error } = await supabase.rpc(
        name,
        parameters
    );

    if (error) {
        throw error;
    }

    return data;

}


// =====================================================
// OBTENER CONTEXTO
// =====================================================

export async function getInitializationContext(serviceId) {

    const result = await executeRpc(

        "get_initialization_context",

        {
            target_service_id: serviceId
        }

    );

    if (

        !result ||

        result.service_id !== serviceId ||

        !Array.isArray(result.personnel) ||

        !Array.isArray(result.service_types) ||

        !result.initialization ||

        typeof result.editable !== "boolean"

    ) {

        throw new Error(
            "No se ha podido recuperar correctamente la inicialización."
        );

    }

    return result;

}


// =====================================================
// PREPARAR DATOS INICIALES
// =====================================================

export function prepareInitializationData(context) {

    const previousData =
        context.initialization.initial_data || {};

    const previousCounters = Array.isArray(
        previousData.counters
    ) ? previousData.counters : [];

    const previousRotations = Array.isArray(
        previousData.rotations
    ) ? previousData.rotations : [];

    const counters = [];

    const rotations = [];

    const warnings = [];

    const counterKeys = new Set();

    const rotationKeys = new Set();


    for (const type of context.service_types) {

        for (const member of context.personnel) {

            const key =
                `${member.member_id}:${type.id}`;

            counterKeys.add(key);

            const previous = previousCounters.find(

                item =>

                    item.member_id === member.member_id &&

                    item.service_type_id === type.id

            );


            counters.push({

                member_id: member.member_id,

                service_type_id: type.id,

               completed_services:
    previous ? previous.completed_services ?? null : 0,

recognized_services:
    previous ? previous.recognized_services ?? null : 0,

pending_recoveries:
    previous ? previous.pending_recoveries ?? null : 0,

backup_completed:
    previous?.backup_completed ?? false,

...prepareIndividualCounter(previous)

            });


            if (

                context.initialization.configured &&

                !previous

            ) {

                warnings.push(

                    `Revisa los nuevos contadores de ${member.identifier} para ${type.name}.`

                );

            }

        }


        for (const [group, label] of INITIAL_PERSONNEL_GROUPS) {

            const members = context.personnel

                .filter(

                    member =>
                        member.personnel_group === group

                )

                .sort(

                    (a, b) => a.seniority - b.seniority

                );


            if (members.length === 0) {

                continue;

            }


            const key = `${type.id}:${group}`;

            rotationKeys.add(key);


            const previous = previousRotations.find(

                item =>

                    item.service_type_id === type.id &&

                    item.personnel_group === group

            );


            const validIds = new Set(

                members.map(member => member.member_id)

            );


            let lastMember =

                previous?.last_member_id ?? null;

            let nextMember =

                previous?.next_member_id ?? null;


            if (

                lastMember !== null &&

                !validIds.has(lastMember)

            ) {

                lastMember = null;

                warnings.push(

                    `Revisa el último titular de ${type.name} (${label}).`

                );

            }


            if (

                nextMember !== null &&

                !validIds.has(nextMember)

            ) {

                nextMember = null;

                warnings.push(

                    `Revisa el siguiente titular de ${type.name} (${label}).`

                );

            }


            rotations.push({

                service_type_id: type.id,

                personnel_group: group,

                last_member_id: lastMember,

                next_member_id: nextMember,

                rotation_number:
                    previous?.rotation_number ?? 1

            });

        }

    }


    const removedCounters = previousCounters.filter(

        item => !counterKeys.has(

            `${item.member_id}:${item.service_type_id}`

        )

    );


    const removedRotations = previousRotations.filter(

        item => !rotationKeys.has(

            `${item.service_type_id}:${item.personnel_group}`

        )

    );


    if (removedCounters.length > 0) {

        warnings.push(

            "Existen contadores guardados de personal o tipos de servicio que ya no están activos."

        );

    }


    if (removedRotations.length > 0) {

        warnings.push(

            "Existen rotaciones guardadas que ya no corresponden al personal o a los tipos activos."

        );

    }


    if (

        context.initialization.configured &&

        context.initialization.rule_version_id !==

            context.rule_version_id

    ) {

        warnings.push(

            "Las normas han cambiado desde el último guardado. Revisa la inicialización."

        );

    }


    return {

                data: {

            ...previousData,

            counters,

            rotations,

            debts: Array.isArray(previousData.debts) ?
    previousData.debts :
    [],

appointments: Array.isArray(previousData.appointments) ?
    previousData.appointments :
    []

        },

        warnings,

        removedCounters,

        removedRotations

    };

}


// =====================================================
// CONVERSION DE FECHAS
// =====================================================

function getDateParts(date, timezone) {

    const formatter = new Intl.DateTimeFormat(

        "en-GB",

        {

            timeZone: timezone,

            year: "numeric",

            month: "2-digit",

            day: "2-digit",

            hour: "2-digit",

            minute: "2-digit",

            second: "2-digit",

            hourCycle: "h23"

        }

    );


    return Object.fromEntries(

        formatter.formatToParts(date)

            .filter(part => part.type !== "literal")

            .map(part => [part.type, part.value])

    );

}


export function formatInitializationDate(

    value,

    timezone

) {

    if (!value) {

        return "";

    }


    const date = new Date(value);

    if (!Number.isFinite(date.getTime())) {

        throw new Error("Fecha de inicio incorrecta.");

    }


    const parts = getDateParts(date, timezone);


    return (

        `${parts.year}-${parts.month}-${parts.day}` +

        `T${parts.hour}:${parts.minute}`

    );

}


export function parseInitializationDate(

    value,

    timezone

) {

    if (

        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)

    ) {

        throw new Error(

            "Indica una fecha y hora de inicio válidas."

        );

    }


    const reference = Date.parse(`${value}:00Z`);

    if (!Number.isFinite(reference)) {

        throw new Error("Fecha de inicio incorrecta.");

    }


    const matches = new Set();


    for (

        let hours = -36;

        hours <= 36;

        hours += 6

    ) {

        const sample = new Date(

            reference + hours * 3600000

        );


        const parts = getDateParts(sample, timezone);


        const localTimestamp = Date.parse(

            `${parts.year}-${parts.month}-${parts.day}` +

            `T${parts.hour}:${parts.minute}:${parts.second}Z`

        );


        const offset =

            localTimestamp - sample.getTime();


        const candidate = new Date(reference - offset);


        if (

            formatInitializationDate(

                candidate.toISOString(),

                timezone

            ) === value

        ) {

            matches.add(candidate.toISOString());

        }

    }


    if (matches.size === 0) {

        throw new Error(

            "La hora seleccionada no existe en la zona horaria del servicio."

        );

    }


    if (matches.size > 1) {

        throw new Error(

            "La hora seleccionada es ambigua por el cambio horario. Selecciona otra hora."

        );

    }


    return [...matches][0];

}


// =====================================================
// GUARDAR BORRADOR
// =====================================================

export async function saveInitialization(

    context,

    effectiveAt,

    initialData,

    notes

) {

    if (!context.editable) {

        throw new Error(

            "Esta inicialización no se puede modificar."

        );

    }


    if (!context.rule_version_id) {

        throw new Error(

            "Debes guardar primero las normas del servicio."

        );

    }


    const result = await executeRpc(

        "save_service_initialization",

        {

            target_service_id:
                context.service_id,

            selected_rule_version_id:
                context.rule_version_id,

            selected_effective_at:
                effectiveAt,

            supplied_initial_data:
                initialData,

            supplied_notes:
                notes || null,

            expected_initialization_id:
                context.initialization.id ?? null,

            expected_updated_at:
                context.initialization.updated_at ?? null

        }

    );


    if (

        !result ||

        result.service_id !== context.service_id ||

        !result.id ||

        !result.updated_at ||

        typeof result.changed !== "boolean"

    ) {

        throw new Error(

            "No se ha podido verificar el guardado. Actualiza los datos antes de continuar."

        );

    }


    return result;

}


// =====================================================
// VALIDAR CONTADORES Y ROTACIONES
// =====================================================

export async function validateInitializationPersonnel(

    serviceId,

    initialData

) {

    const result = await executeRpc(

        "validate_initialization_personnel",

        {

            target_service_id: serviceId,

            supplied_data: initialData

        }

    );


    if (

        !result ||

        typeof result.valid !== "boolean" ||

        !Array.isArray(result.errors)

    ) {

        throw new Error(

            "No se ha podido comprobar la inicialización."

        );

    }


    return result;

}


// =====================================================
// MENSAJES DE ERROR
// =====================================================

export async function validateInitializationDebts(
    serviceId,
    initialData
) {
    const result = await executeRpc(
        "validate_initialization_debts",
        {
            target_service_id: serviceId,
            supplied_data: initialData
        }
    );

    if (
        !result ||
        typeof result.valid !== "boolean" ||
        !Array.isArray(result.errors)
    ) {
        throw new Error(
            "No se han podido comprobar las deudas iniciales."
        );
    }

    return result;
}

export async function calculateInitializationPeriod(
    serviceId,
    typeId,
    startDate
) {

    return executeRpc(
        "calculate_initialization_period",
        {
            target_service_id: serviceId,
            target_service_type_id: typeId,
            selected_start_date: startDate
        }
    );

}


export async function validateInitializationAppointments(
    serviceId,
    initialData
) {

    const result = await executeRpc(
        "validate_initialization_appointments",
        {
            target_service_id: serviceId,
            supplied_data: initialData
        }
    );

    if (
        !result ||
        typeof result.valid !== "boolean" ||
        !Array.isArray(result.errors)
    ) {
        throw new Error(
            "No se ha podido comprobar el listado de nombramientos."
        );
    }

    return result;

}


export async function validateInitializationSituation(
    serviceId,
    initialData,
    effectiveAt
) {

    const result = await executeRpc(
        "validate_initialization_situation",
        {
            target_service_id: serviceId,
            supplied_data: initialData,
            selected_effective_at: effectiveAt
        }
    );

    if (
        !result ||
        typeof result.valid !== "boolean" ||
        !Array.isArray(result.errors)
    ) {

        throw new Error(
            "No se ha podido comprobar la situación individual."
        );

    }

    return result;

}


export async function validateInitializationCommitments(
    serviceId,
    initialData,
    effectiveAt
) {

    const result = await executeRpc(

        "validate_initialization_commitments",

        {

            target_service_id: serviceId,

            supplied_data: initialData,

            selected_effective_at: effectiveAt

        }

    );

    if (

        !result ||

        typeof result.valid !== "boolean" ||

        !Array.isArray(result.errors)

    ) {

        throw new Error(
            "No se han podido comprobar los compromisos iniciales."
        );

    }

    return result;

}


export function getInitializationErrorMessage(error) {

    if (error?.code === "42501") {

        return "No tienes permisos para realizar esta operación.";

    }


    if (error?.code === "40001") {

        return "Los datos han cambiado. Actualiza la información antes de volver a guardar.";

    }


    if (

        error?.code === "22023" ||

        error?.code === "P0001" ||

        error instanceof Error

    ) {

        return error.message;

    }


    return "No se ha podido completar la operación. Comprueba la conexión e inténtalo de nuevo.";

}
