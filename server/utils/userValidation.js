import validator from 'validator'
import { createError } from './error.js'

const USERNAME_PATTERN = /^[a-zA-Z0-9_.-]+$/
const PHONE_PATTERN = /^\+?[0-9]{7,15}$/

const normalizeString = (value) => {
    if (typeof value !== 'string') return value
    return value.trim()
}

const normalizeEmail = (email) => {
    const normalizedEmail = normalizeString(email)
    if (!normalizedEmail) return ''

    return validator.normalizeEmail(normalizedEmail) || normalizedEmail
}

const normalizePhone = (phone) => {
    const normalizedPhone = normalizeString(String(phone ?? ''))
    return normalizedPhone.replace(/[\s()-]/g, '')
}

const validateRequiredString = (data, field, label, errors) => {
    if (!data[field]) {
        errors.push(`${label} is required`)
        return
    }

    if (typeof data[field] !== 'string') {
        errors.push(`${label} must be a string`)
    }
}

const validateName = (value, label, errors) => {
    if (!value) return
    if (!validator.isLength(value, { min: 1, max: 50 })) {
        errors.push(`${label} must be between 1 and 50 characters`)
    }
}

const validateUsername = (username, errors) => {
    if (!username) return
    if (!validator.isLength(username, { min: 3, max: 50 })) {
        errors.push('Username must be between 3 and 50 characters')
    }
    if (!USERNAME_PATTERN.test(username)) {
        errors.push('Username may only contain letters, numbers, dots, underscores, and hyphens')
    }
}

const validatePhone = (phone, errors) => {
    if (!phone) return
    if (!PHONE_PATTERN.test(phone)) {
        errors.push('Phone must contain 7 to 15 digits and may start with +')
    }
}

const validateEmail = (email, errors) => {
    if (!email) return
    if (!validator.isEmail(email)) {
        errors.push('Invalid email address')
    }
}

const validatePassword = (password, errors) => {
    if (!password) return
    if (!validator.isLength(password, { min: 8, max: 128 })) {
        errors.push('Password must be between 8 and 128 characters')
    }
}

const failIfInvalid = (errors) => {
    if (errors.length > 0) {
        throw createError(400, errors.join(', '))
    }
}

export const sanitizeUserPayload = (payload = {}) => ({
    firstName: normalizeString(payload.firstName),
    lastName: normalizeString(payload.lastName),
    username: normalizeString(payload.username),
    phone: normalizePhone(payload.phone),
    city: normalizeString(payload.city),
    CNIC: normalizeString(payload.CNIC),
    email: normalizeEmail(payload.email),
})

export const validateCreateClientPayload = (payload = {}) => {
    const sanitizedPayload = sanitizeUserPayload(payload)
    const errors = []

    validateRequiredString(sanitizedPayload, 'firstName', 'First name', errors)
    validateRequiredString(sanitizedPayload, 'lastName', 'Last name', errors)
    validateRequiredString(sanitizedPayload, 'username', 'Username', errors)
    validateRequiredString(sanitizedPayload, 'phone', 'Phone', errors)

    validateName(sanitizedPayload.firstName, 'First name', errors)
    validateName(sanitizedPayload.lastName, 'Last name', errors)
    validateUsername(sanitizedPayload.username, errors)
    validatePhone(sanitizedPayload.phone, errors)
    validateEmail(sanitizedPayload.email, errors)

    failIfInvalid(errors)

    return sanitizedPayload
}

export const validateCreateEmployeePayload = (payload = {}) => {
    const sanitizedPayload = validateCreateClientPayload(payload)
    const password = payload.password
    const errors = []

    validateRequiredString({ password }, 'password', 'Password', errors)
    validatePassword(password, errors)

    failIfInvalid(errors)

    return { ...sanitizedPayload, password }
}

export const validateUpdateUserPayload = (payload = {}) => {
    const allowedFields = ['firstName', 'lastName', 'username', 'phone', 'city', 'CNIC', 'email']
    const updatePayload = {}

    for (const field of allowedFields) {
        if (Object.prototype.hasOwnProperty.call(payload, field)) {
            updatePayload[field] = payload[field]
        }
    }

    if (Object.keys(updatePayload).length === 0) {
        throw createError(400, 'Provide at least one valid user field to update')
    }

    const sanitizedPayload = sanitizeUserPayload(updatePayload)
    const errors = []

    if (Object.prototype.hasOwnProperty.call(updatePayload, 'firstName')) {
        validateRequiredString(sanitizedPayload, 'firstName', 'First name', errors)
        validateName(sanitizedPayload.firstName, 'First name', errors)
    }
    if (Object.prototype.hasOwnProperty.call(updatePayload, 'lastName')) {
        validateRequiredString(sanitizedPayload, 'lastName', 'Last name', errors)
        validateName(sanitizedPayload.lastName, 'Last name', errors)
    }
    if (Object.prototype.hasOwnProperty.call(updatePayload, 'username')) {
        validateRequiredString(sanitizedPayload, 'username', 'Username', errors)
        validateUsername(sanitizedPayload.username, errors)
    }
    if (Object.prototype.hasOwnProperty.call(updatePayload, 'phone')) {
        validateRequiredString(sanitizedPayload, 'phone', 'Phone', errors)
        validatePhone(sanitizedPayload.phone, errors)
    }
    if (Object.prototype.hasOwnProperty.call(updatePayload, 'email')) {
        validateEmail(sanitizedPayload.email, errors)
    }

    failIfInvalid(errors)

    return Object.fromEntries(
        Object.entries(sanitizedPayload).filter(([field]) =>
            Object.prototype.hasOwnProperty.call(updatePayload, field)
        )
    )
}

export const toSafeUser = (user) => {
    const safeUser = user?.toObject ? user.toObject() : { ...user }
    delete safeUser.password
    return safeUser
}
