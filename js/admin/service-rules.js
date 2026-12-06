import { supabase } from "../supabase.js";


// Validar identificadores

function validateServiceId(serviceId) {

    if (
        typeof serviceId !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(serviceId)
    ) {
        throw new Error(
            "El identificador del servicio no es válido."
        );
    }
}


// Validar numero de version

function validateVersion(version, minimum = 0) {

    if (
        !Number.isInteger(version) ||
        version < minimum
    ) {
        throw new Error(
            "La versión de las normas no es válida."
        );
    }
}


// Validar objeto de normas

function validateRulesObject(rules) {

    if (
        !rules ||
        typeof rules !== "object" ||
        Array.isArray(rules) ||
        rules.schema_version !== 1
    ) {
        throw new Error(
            "La estructura de las normas no es válida."
        );
    }
}


// Validar respuesta de Supabase

function validateConfiguration(data, serviceId) {

    if (
        !data ||
        typeof data !== "object" ||
        data.service_id !== serviceId ||
        typeof data.configured !== "boolean"
    ) {
        throw new Error(
            "No se ha podido confirmar la configuración recibida."
        );
    }

    validateVersion(data.version);

    validateRulesObject(data.rules);

    if (data.configured) {

        if (
            data.version < 1 ||
            !data.version_id ||
            !data.effective_from
        ) {
            throw new Error(
                "La versión recibida está incompleta."
            );
        }

    } else {

        if (
            data.version !== 0 ||
            data.version_id !== null
        ) {
            throw new Error(
                "El estado inicial de las normas no es válido."
            );
        }
    }

    return data;
}


// Obtener normas predeterminadas

export async function getDefaultServiceRules() {

    const { data, error } = await supabase.rpc(
        "get_default_service_rules"
    );

    if (error) throw error;

    validateRulesObject(data);

    return data;
}


// Obtener normas de un servicio

export async function getServiceRules(serviceId) {

    validateServiceId(serviceId);

    const { data, error } = await supabase.rpc(
        "get_service_rules",
        {
            target_service_id: serviceId
        }
    );

    if (error) throw error;

    return validateConfiguration(
        data,
        serviceId
    );
}


// Guardar normas de un servicio

export async function saveServiceRules(
    serviceId,
    rules,
    expectedVersion,
    modificationReason
) {

    validateServiceId(serviceId);

    validateVersion(expectedVersion);

    validateRulesObject(rules);

    const reason =
        String(modificationReason ?? "").trim();

    if (reason.length > 1000) {

        throw new Error(
            "El motivo no puede superar los 1000 caracteres."
        );
    }

    const { data, error } = await supabase.rpc(
        "save_service_rules",
        {
            target_service_id: serviceId,
            supplied_rules: rules,
            expected_version: expectedVersion,
            modification_reason: reason
        }
    );

    if (error) throw error;

    const configuration =
        validateConfiguration(data, serviceId);

    if (
        !configuration.configured ||
        typeof configuration.changed !== "boolean"
    ) {
        throw new Error(
            "No se ha podido confirmar el guardado de las normas."
        );
    }

    const expectedResultVersion =
        expectedVersion +
        (configuration.changed ? 1 : 0);

    if (
        configuration.version !==
        expectedResultVersion
    ) {
        throw new Error(
            "La versión guardada no coincide con la esperada."
        );
    }

    return configuration;
}


// Copiar normas entre servicios

export async function copyServiceRules(
    sourceServiceId,
    targetServiceId,
    expectedSourceVersion,
    expectedTargetVersion
) {

    validateServiceId(sourceServiceId);

    validateServiceId(targetServiceId);

    validateVersion(expectedSourceVersion, 1);

    validateVersion(expectedTargetVersion);

    if (sourceServiceId === targetServiceId) {

        throw new Error(
            "No se pueden copiar las normas al mismo servicio."
        );
    }

    const { data, error } = await supabase.rpc(
        "copy_service_rules",
        {
            source_service_id: sourceServiceId,
            target_service_id: targetServiceId,
            expected_source_version:
                expectedSourceVersion,
            expected_target_version:
                expectedTargetVersion
        }
    );

    if (error) throw error;

    const configuration =
        validateConfiguration(
            data,
            targetServiceId
        );

    if (
        !configuration.configured ||
        typeof configuration.changed !== "boolean" ||
        configuration.source_service_id !==
            sourceServiceId ||
        configuration.source_version !==
            expectedSourceVersion
    ) {
        throw new Error(
            "No se ha podido confirmar la copia de las normas."
        );
    }

    const expectedResultVersion =
        expectedTargetVersion +
        (configuration.changed ? 1 : 0);

    if (
        configuration.version !==
        expectedResultVersion
    ) {
        throw new Error(
            "La versión copiada no coincide con la esperada."
        );
    }

    return configuration;
}


// Obtener servicios disponibles para copiar normas

export async function getRuleSourceServices(
    targetServiceId
) {

    validateServiceId(targetServiceId);

    const { data, error } = await supabase
        .from("services")
        .select("id, name, status")
        .neq("id", targetServiceId)
        .order("name");

    if (error) throw error;

    if (!Array.isArray(data)) {

        throw new Error(
            "No se ha podido obtener el listado de servicios."
        );
    }

    const results = await Promise.all(

        data.map(async service => {

            const configuration =
                await getServiceRules(service.id);

            if (!configuration.configured) {

                return null;
            }

            return {
                id: service.id,
                name: service.name,
                status: service.status,
                version: configuration.version
            };
        })

    );

    return results.filter(
        service => service !== null
    );
}


// Obtener mensajes de error comprensibles

export function getServiceRulesErrorMessage(error) {

    const message = error?.message ?? "";

    if (error?.code === "42501") {

        return "No tienes permisos para gestionar las normas.";
    }

    if (error?.code === "40001") {

        return "Las normas han cambiado desde otra sesión. Actualiza la configuración antes de continuar.";
    }

    const knownMessages = [

        "El servicio no existe",
        "El servicio debe estar en borrador",
        "El servicio de origen",
        "No se pueden copiar",
        "Debes seleccionar",
        "El motivo debe contener",
        "La version",
        "La versión",
        "La norma",
        "Falta la norma",
        "Norma desconocida",
        "Tipo de dato incorrecto",
        "Valor numerico incorrecto",
        "Modalidad de imaginaria",
        "La imaginaria es obligatoria",
        "La auditoria es obligatoria",
        "La justificacion",
        "La confirmacion",
        "La estructura",
        "El identificador",
        "El motivo no puede",
        "No se ha podido confirmar",
        "No se ha podido obtener"

    ];

    if (
        knownMessages.some(
            item => message.startsWith(item)
        )
    ) {

        return message;
    }

    return "No se ha podido completar la operación. Comprueba la conexión y actualiza la configuración antes de volver a intentarlo.";
}
