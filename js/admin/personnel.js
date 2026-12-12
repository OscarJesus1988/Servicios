import { supabase } from "../supabase.js";


export const PERSONNEL_GROUPS = [

    ["ordinary", "Ordinarios"],

    ["extraordinary", "Extraordinarios"]

];


function validateId(id) {

    const pattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!pattern.test(id)) {

        throw new Error("Identificador interno incorrecto.");

    }

}


export function validateIdentifier(identifier) {

    if (typeof identifier !== "string") {

        return "Identificador incorrecto.";

    }

    const value = identifier.trim();

    if (value.length < 1 || value.length > 100) {

        return "El identificador debe tener entre 1 y 100 caracteres.";

    }

    return null;

}


function validateSeniority(value) {

    if (!Number.isInteger(value) || value < 1) {

        throw new Error("Posición de antigüedad incorrecta.");

    }

}


function validatePersonnel(data) {

    if (!Array.isArray(data)) {

        throw new Error("Respuesta de personal incorrecta.");

    }

    for (const member of data) {

        validateId(member.member_id);

        validateId(member.worker_id);

        validateSeniority(member.seniority);

        if (

            validateIdentifier(member.identifier)

            || !["ordinary", "extraordinary"]
                .includes(member.personnel_group)

            || typeof member.active !== "boolean"

            || typeof member.worker_active !== "boolean"

            || typeof member.access_enabled !== "boolean"

        ) {

            throw new Error("Datos de trabajador incorrectos.");

        }

    }

    return data;

}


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


export async function getServicePersonnel(serviceId) {

    validateId(serviceId);

    const data = await executeRpc(

        "get_service_personnel",

        {
            target_service_id: serviceId
        }

    );

    return validatePersonnel(data);

}


export async function getAvailableWorkers(serviceId) {

    validateId(serviceId);

    const data = await executeRpc(

        "get_available_workers",

        {
            target_service_id: serviceId
        }

    );

    if (!Array.isArray(data)) {

        throw new Error("Lista de trabajadores incorrecta.");

    }

    for (const worker of data) {

        validateId(worker.worker_id);

        if (validateIdentifier(worker.identifier)) {

            throw new Error("Identificador incorrecto.");

        }

    }

    return data;

}


export async function addServicePersonnel(

    serviceId,

    group,

    identifiers,

    startingSeniority

) {

    validateId(serviceId);

    validateSeniority(startingSeniority);

    if (!["ordinary", "extraordinary"].includes(group)) {

        throw new Error("Grupo incorrecto.");

    }

    if (

        !Array.isArray(identifiers)

        || identifiers.length < 1

        || identifiers.length > 1000

    ) {

        throw new Error("Introduce entre 1 y 1000 identificadores.");

    }

    for (const identifier of identifiers) {

        const error = validateIdentifier(identifier);

        if (error) {

            throw new Error(error);

        }

    }

    const normalized = identifiers.map(

        identifier => identifier.trim()

    );

    if (

        new Set(
            normalized.map(value => value.toLowerCase())
        ).size !== normalized.length

    ) {

        throw new Error("Hay identificadores repetidos.");

    }

    const data = await executeRpc(

        "add_service_personnel",

        {

            target_service_id: serviceId,

            selected_group: group,

            identifiers: normalized,

            starting_seniority: startingSeniority

        }

    );

    if (data?.added_count !== normalized.length) {

        throw new Error("No se ha podido verificar la incorporación.");

    }

    validatePersonnel(data.personnel);

    return data;

}


export async function renameWorker(

    workerId,

    newIdentifier,

    expectedIdentifier

) {

    validateId(workerId);

    const error = validateIdentifier(newIdentifier);

    if (error) {

        throw new Error(error);

    }

    const data = await executeRpc(

        "rename_worker",

        {

            target_worker_id: workerId,

            new_identifier: newIdentifier.trim(),

            expected_identifier: expectedIdentifier

        }

    );

    if (

        data?.worker_id !== workerId

        || typeof data.changed !== "boolean"

        || validateIdentifier(data.identifier)

    ) {

        throw new Error("No se ha podido verificar el cambio.");

    }

    return data;

}


export async function moveServiceMember(

    serviceId,

    memberId,

    newSeniority,

    expectedSeniority

) {

    validateId(serviceId);

    validateId(memberId);

    validateSeniority(newSeniority);

    validateSeniority(expectedSeniority);

    const data = await executeRpc(

        "move_service_member",

        {

            target_service_id: serviceId,

            target_member_id: memberId,

            new_seniority: newSeniority,

            expected_seniority: expectedSeniority

        }

    );

    if (typeof data?.changed !== "boolean") {

        throw new Error("No se ha podido verificar la modificación.");

    }

    validatePersonnel(data.personnel);

    return data;

}


export async function removeServiceMember(

    serviceId,

    memberId,

    expectedSeniority,

    confirmedRemoval

) {

    validateId(serviceId);

    validateId(memberId);

    validateSeniority(expectedSeniority);

    if (confirmedRemoval !== true) {

        throw new Error("Debes confirmar la baja.");

    }

    const data = await executeRpc(

        "remove_service_member",

        {

            target_service_id: serviceId,

            target_member_id: memberId,

            expected_seniority: expectedSeniority,

            confirmed_removal: true

        }

    );

    if (

        data?.removed !== true

        || data.member_id !== memberId

    ) {

        throw new Error("No se ha podido verificar la baja.");

    }

    validatePersonnel(data.personnel);

    return data;

}


export async function reinstateServiceMember(

    serviceId,

    memberId,

    newSeniority,

    expectedLeftAt,

    confirmedReinstatement

) {

    validateId(serviceId);

    validateId(memberId);

    validateSeniority(newSeniority);

    if (

        typeof expectedLeftAt !== "string"

        || !Number.isFinite(Date.parse(expectedLeftAt))

    ) {

        throw new Error("Fecha de baja incorrecta.");

    }

    if (confirmedReinstatement !== true) {

        throw new Error("Debes confirmar la reincorporación.");

    }

    const data = await executeRpc(

        "reinstate_service_member",

        {

            target_service_id: serviceId,

            target_member_id: memberId,

            new_seniority: newSeniority,

            expected_left_at: expectedLeftAt,

            confirmed_reinstatement: true

        }

    );

    if (

        data?.reinstated !== true

        || data.member_id !== memberId

        || data.seniority !== newSeniority

    ) {

        throw new Error(

            "No se ha podido verificar la reincorporación."

        );

    }

    validatePersonnel(data.personnel);

    return data;

}


export function getPersonnelErrorMessage(error) {

    if (error?.code === "42501") {

        return "No tienes permisos para gestionar el personal.";

    }

    if (error?.code === "40001") {

        return "Los datos han cambiado. Actualiza el personal antes de continuar.";

    }

    if (error?.code === "23505") {

        return "Existe un identificador o una posición duplicada.";

    }

    if (

        error?.code === "22023"

        || error?.code === "P0001"

        || error instanceof Error

    ) {

        return error.message;

    }

    return "No se ha podido completar la operación. Comprueba la conexión y actualiza el personal.";

}
