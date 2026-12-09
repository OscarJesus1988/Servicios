const FIXED_RULE_VALUES = Object.freeze({

    "rotation.equal_distribution_by_type": true,

    "deductions.full_days": true,

    "recoveries.enabled": true,
    "recoveries.independent_by_type": true,
    "recoveries.recover_missing_backup": false,

    "backup.required": true,
    "backup.consecutive_backup_allowed": true,

    "personnel.extraordinary_only_to_minimum": true,

    "long_absence.enabled": true,
    "long_absence.recognize_missed_services": true,

    "exchanges.same_type_only": true,
    "exchanges.counterpart_consent_required": true,
    "exchanges.administrator_approval_required": true,
    "exchanges.justification_required": true,

    "exceptions.manual_overrides_allowed": true,
    "exceptions.justification_required": true,
    "exceptions.confirmation_required": true,
    "exceptions.audit_required": true

});


const RULE_GROUP_DEFINITIONS = [

    {
        title: "1. Rotación y reparto de servicios",
        fields: [
            ["rotation.equal_distribution_by_type",
                "Igualdad de servicios por tipo", "boolean"],

            ["rotation.annual_reset",
                "Reinicio anual de contadores", "boolean"],

            ["rotation.minimum_rest_hours",
                "Descanso mínimo entre servicios", "number",
                0, 365, "días", "Sin descanso mínimo", 24]
        ]
    },

    {
        title: "2. Deducciones y disponibilidad",
        fields: [
            ["deductions.full_days",
                "Deducciones por días completos", "boolean"],

            ["deductions.holder_return_wait_days",
                "Espera tras una deducción para ser titular",
                "number", 0, 365, "días", "Sin espera"],

            ["deductions.backup_return_wait_days",
                "Espera tras una deducción para ser imaginaria",
                "number", 0, 365, "días", "Sin espera"],

            ["deductions.protect_published_appointments",
                "Proteger los nombramientos publicados", "boolean"],

            ["deductions.exceptional_deductions_allowed",
                "Permitir deducciones excepcionales", "boolean"],

            ["deductions.block_publication_on_pending_deductions",
                "Bloquear publicación con deducciones pendientes",
                "boolean"]
        ]
    },

    {
        title: "3. Recuperaciones",
        fields: [
            ["recoveries.enabled",
                "Recuperar servicios pendientes", "boolean"],

            ["recoveries.independent_by_type",
                "Recuperaciones independientes por tipo",
                "boolean"],

            ["recoveries.highest_pending_first",
                "Priorizar a quien tenga más recuperaciones",
                "boolean"],

            ["recoveries.seniority_tiebreak",
                "Desempatar según el sentido de nombramiento",
                "boolean"],

            ["recoveries.protect_published_forecast",
                "Respetar la previsión publicada", "boolean"],

            ["recoveries.schedule_after_known_absence",
                "Programar recuperaciones tras ausencias conocidas",
                "boolean"],

            ["recoveries.recover_missing_backup",
                "Recuperar imaginarias no realizadas", "boolean"]
        ]
    },

    {
        title: "4. Imaginarias y sustituciones",
        fields: [
            ["backup.required",
                "Imaginaria obligatoria", "fixed"],

            ["backup.previous_backup_requirement",
                "Imaginaria previa al nombramiento como titular",
                "select", [
                    ["none", "No necesaria"],
                    ["preferred", "Regla general, con excepciones"],
                    ["mandatory", "Obligatoria"]
                ]],

            ["backup.consecutive_backup_allowed",
                "Permitir imaginarias consecutivas", "boolean"],

            ["backup.next_eligible_member_first",
                "Priorizar al siguiente trabajador disponible",
                "boolean"],

            ["backup.credit_backup_on_emergency_holder",
                "Contabilizar imaginaria al titular de urgencia",
                "boolean"],

            ["substitutions.shared_credit_threshold_percent",
                "Umbral de cómputo compartido",
                "number", 1, 99, "%"],

            ["substitutions.credit_both_at_threshold",
                "Contabilizar a ambos al alcanzar exactamente el umbral",
                "boolean"]
        ]
    },

    {
        title: "5. Personal ordinario y extraordinario",
        fields: [
             ["personnel.minimum_available_ordinary",
                "Número mínimo de trabajadores disponibles",
                "number", 2, 10000, "personas"],

            ["personnel.extraordinary_enabled",
                "Activar automáticamente extraordinarios cuando no haya suficientes ordinarios",
                "boolean"],

            ["personnel.extraordinary_only_to_minimum",
                "Incorporar únicamente los extraordinarios necesarios para alcanzar el mínimo",
                "boolean"],

            ["personnel.ordinary_priority",
                "Prioridad del personal ordinario", "boolean"],

            ["personnel.independent_extraordinary_rotation",
                "Rotación independiente de extraordinarios", "boolean"],

            ["personnel.extraordinary_recoveries_only_when_active",
                "Recuperaciones de extraordinarios solo con cuadrante activo",
                "boolean"],

            ["personnel.ordinary_return_priority",
                "Priorizar ordinarios al reincorporarse", "boolean"],

            ["personnel.protect_confirmed_extraordinary",
                "Proteger nombramientos confirmados de extraordinarios",
                "boolean"],

            ["personnel.new_member_protect_published_forecast",
                "Respetar la previsión al incorporar nuevos trabajadores",
                "boolean"],

            ["personnel.cancel_pending_on_permanent_departure",
                "Cancelar obligaciones pendientes por baja definitiva",
                "boolean"]
        ]
    },

    {
        title: "6. Ausencias de larga duración",
        fields: [
            ["long_absence.enabled",
                "Aplicar normas de ausencia de larga duración",
                "boolean"],

            ["long_absence.minimum_days",
                "Duración mínima de la ausencia",
                "number", 1, 3650, "días"],

            ["long_absence.recognize_missed_services",
                "Dar por realizados los servicios afectados",
                "boolean"],

            ["long_absence.retroactive_recognition",
                "Reconocimiento retroactivo de servicios",
                "boolean"],

            ["long_absence.combine_work_and_medical_absences",
                "Combinar ausencias laborales y médicas",
                "boolean"],

            ["long_absence.allow_gaps_without_appointment_opportunity",
                "Admitir intervalos sin posibilidad de nombramiento",
                "boolean"],

            ["long_absence.official_leave_must_be_continuous",
                "Exigir continuidad en permisos oficiales",
                "boolean"],

            ["long_absence.include_personal_days",
                "Incluir días de asuntos propios", "boolean"],

            ["long_absence.preserve_previous_debts",
                "Conservar las deudas anteriores a la ausencia",
                "boolean"]
        ]
    },

    {
        title: "7. Intercambios y deudas",
        fields: [
            ["exchanges.holder_exchange_allowed",
                "Permitir intercambios entre titulares", "boolean"],

            ["exchanges.backup_exchange_allowed",
                "Permitir intercambios entre imaginarias", "boolean"],

            ["exchanges.deferred_exchange_allowed",
                "Permitir intercambios aplazados con deuda",
                "boolean"],

            ["exchanges.cross_group_exchange_allowed",
                "Permitir intercambios entre ordinarios y extraordinarios",
                "boolean"],

            ["exchanges.maximum_annual_exchanges",
                "Máximo de intercambios anuales",
                "number", 0, 10000, "intercambios", "Sin límite"],

            ["exchanges.same_type_only",
                "Intercambios únicamente del mismo tipo de servicio",
                "boolean"],

            ["exchanges.counterpart_consent_required",
                "Consentimiento del otro trabajador", "boolean"],

            ["exchanges.administrator_approval_required",
                "Autorización del administrador", "boolean"],

            ["exchanges.justification_required",
                "Justificación obligatoria del intercambio",
                "boolean"],

            ["exchanges.preserve_natural_rotation",
                "Conservar la rotación natural", "boolean"],

            ["exchanges.preserve_existing_debts",
                "Conservar las deudas existentes", "boolean"],

            ["exchanges.protect_third_parties",
                "No perjudicar a terceros", "boolean"],

            ["debts.expiration_days",
                "Caducidad de deudas",
                "number", 0, 36500, "días", "No caducan"],

            ["debts.reciprocal_offset_enabled",
                "Compensar deudas recíprocas", "boolean"],

            ["debts.settle_only_after_performance",
                "Saldar deudas únicamente tras realizar el servicio",
                "boolean"],

            ["debts.preserve_if_debtor_unavailable",
                "Conservar deuda si el deudor no está disponible",
                "boolean"]
        ]
    },

    {
        title: "8. Excepciones y modificaciones manuales",
        fields: [
            ["exceptions.manual_overrides_allowed",
                "Permitir excepciones manuales", "boolean"],

            ["exceptions.justification_required",
                "Justificación obligatoria", "fixed"],

            ["exceptions.confirmation_required",
                "Confirmación obligatoria", "fixed"],

            ["exceptions.show_consequences",
                "Mostrar las consecuencias de la modificación",
                "boolean"],

            ["exceptions.notify_affected_members",
                "Notificar a los trabajadores afectados",
                "boolean"],

            ["exceptions.recalculate_forecast",
                "Recalcular la previsión", "boolean"],

            ["exceptions.audit_required",
                "Registro obligatorio en el historial", "fixed"]
        ]
    }

];


export const RULE_GROUPS = RULE_GROUP_DEFINITIONS.map(
    group => ({

        ...group,

        fields: group.fields.map(field => {

            const [path, label] = field;

            if (
                Object.prototype.hasOwnProperty.call(
                    FIXED_RULE_VALUES,
                    path
                )
            ) {

                return [
                    path,
                    label,
                    "fixed",
                    FIXED_RULE_VALUES[path]
                ];
            }

            return field;
        })

    })
);


// Obtener el valor de una norma

export function getRuleValue(rules, path) {

    const keys = path.split(".");

    return keys.reduce(
        (current, key) => current?.[key],
        rules
    );
}


// Modificar el valor de una norma

export function setRuleValue(rules, path, value) {

    const keys = path.split(".");

    const lastKey = keys.pop();

    const target = keys.reduce(
        (current, key) => current[key],
        rules
    );

    target[lastKey] = value;
}


// Crear una copia independiente de las normas

export function cloneRules(rules) {

    return JSON.parse(
        JSON.stringify(rules)
    );
}


// Comparar configuraciones sin depender del orden de claves

function normalizeRules(value) {

    if (Array.isArray(value)) {

        return value.map(normalizeRules);
    }

    if (
        value !== null &&
        typeof value === "object"
    ) {

        return Object.fromEntries(

            Object.keys(value)
                .sort()
                .map(key => [
                    key,
                    normalizeRules(value[key])
                ])

        );
    }

    return value;
}


export function rulesAreEqual(first, second) {

    return JSON.stringify(
        normalizeRules(first)
    ) === JSON.stringify(
        normalizeRules(second)
    );
}
