import test from 'node:test'
import assert from 'node:assert/strict'
import {
    sanitizeUserPayload,
    toSafeUser,
    validateCreateClientPayload,
    validateCreateEmployeePayload,
    validateUpdateUserPayload,
} from '../utils/userValidation.js'

test('validateCreateClientPayload accepts valid client data and normalizes fields', () => {
    const result = validateCreateClientPayload({
        firstName: '  Test  ',
        lastName: ' Client ',
        username: ' test.client ',
        phone: ' +92 (300) 123-4567 ',
        email: ' TEST.CLIENT@EXAMPLE.COM ',
        role: 'super_admin',
    })

    assert.equal(result.firstName, 'Test')
    assert.equal(result.lastName, 'Client')
    assert.equal(result.username, 'test.client')
    assert.equal(result.phone, '+923001234567')
    assert.equal(result.email, 'test.client@example.com')
    assert.equal(result.role, undefined)
})

test('validateCreateClientPayload rejects missing and malformed fields', () => {
    assert.throws(
        () => validateCreateClientPayload({
            firstName: '',
            lastName: 'Client',
            username: 'a!',
            phone: '12',
            email: 'bad-email',
        }),
        (error) => {
            assert.equal(error.status, 400)
            assert.match(error.message, /First name is required/)
            assert.match(error.message, /Username/)
            assert.match(error.message, /Phone/)
            assert.match(error.message, /Invalid email address/)
            return true
        }
    )
})

test('validateCreateEmployeePayload requires a strong enough password', () => {
    assert.throws(
        () => validateCreateEmployeePayload({
            firstName: 'Test',
            lastName: 'Employee',
            username: 'testemployee',
            phone: '1234567890',
            password: 'short',
        }),
        /Password must be between 8 and 128 characters/
    )
})

test('validateUpdateUserPayload whitelists profile fields and rejects empty updates', () => {
    const result = validateUpdateUserPayload({
        firstName: ' Updated ',
        role: 'super_admin',
        password: 'new-password',
        uid: '999999',
    })

    assert.deepEqual(result, { firstName: 'Updated' })

    assert.throws(
        () => validateUpdateUserPayload({ role: 'super_admin', password: 'new-password' }),
        /Provide at least one valid user field to update/
    )
})

test('toSafeUser removes password from plain objects and model-like documents', () => {
    assert.deepEqual(
        toSafeUser({ username: 'plain', password: 'hash' }),
        { username: 'plain' }
    )

    const safeDocument = toSafeUser({
        username: 'document',
        password: 'hash',
        toObject() {
            return { username: this.username, password: this.password }
        },
    })

    assert.deepEqual(safeDocument, { username: 'document' })
})

test('sanitizeUserPayload keeps optional empty email as empty string', () => {
    const result = sanitizeUserPayload({ email: '', phone: '123 456 7890' })

    assert.equal(result.email, '')
    assert.equal(result.phone, '1234567890')
})
